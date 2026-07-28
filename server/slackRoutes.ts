/**
 * Express routes for Slack slash command and interaction endpoints.
 * POST /api/slack/command  — handles /ticket slash command
 * POST /api/slack/interaction — handles modal submission
 */
import { Router } from "express";
import { createTicket, logError } from "./db";
import {
  LISTING_CHANNEL_NAME,
  LISTING_CHANNEL_ID,
  openTicketModal,
  postChannelNotification,
  REQUEST_TYPES,
} from "./slack";
import type { InsertTicket } from "../drizzle/schema";

const slackRouter = Router();

// Verify the request is from the correct Slack channel
function verifyChannel(channelName: string): boolean {
  // Strip leading # if present
  const clean = channelName.replace(/^#/, "");
  // Accept by channel name or confirmed channel ID
  return clean === LISTING_CHANNEL_NAME || clean === LISTING_CHANNEL_ID;
}

/**
 * POST /api/slack/command
 * Receives the /ticket slash command from Slack.
 * Restricted to #listing-team-secure channel only.
 */
slackRouter.post("/command", async (req, res) => {
  try {
    const { channel_name, trigger_id, user_name, user_id } = req.body;

    // Restrict to the correct channel
    if (!verifyChannel(channel_name)) {
      return res.json({
        response_type: "ephemeral",
        text: `The /ticket command is only available in #${LISTING_CHANNEL_NAME}. Please use it there.`,
      });
    }

    // Open the modal
    await openTicketModal(trigger_id);

    // Acknowledge immediately (Slack requires response within 3s)
    return res.json({
      response_type: "ephemeral",
      text: "Opening your listing request form...",
    });
  } catch (err: any) {
    await logError({
      source: "slack.command",
      message: err.message,
      stack: err.stack,
    });
    return res.status(200).json({
      response_type: "ephemeral",
      text: "Something went wrong opening the request form. Please try again.",
    });
  }
});

/**
 * POST /api/slack/interaction
 * Handles modal submission from Slack.
 * Creates the ticket and posts channel notification.
 */
slackRouter.post("/interaction", async (req, res) => {
  try {
    let payload: any;
    if (req.body.payload) {
      payload = JSON.parse(req.body.payload);
    } else {
      payload = req.body;
    }

    if (payload.type !== "view_submission") {
      return res.status(200).send();
    }

    if (payload.view?.callback_id !== "mvt_ticket_modal") {
      return res.status(200).send();
    }

    const values = payload.view.state.values;
    const requestType = values?.request_type_block?.request_type?.selected_option?.value;
    const priority = values?.priority_block?.priority?.selected_option?.value ?? "medium";
    const propertyAddress = values?.property_block?.property_address?.value ?? "";
    const description = values?.description_block?.description?.value ?? "";
    const submitterName = payload.user?.name ?? "Unknown";
    const submitterSlackId = payload.user?.id;

    // Validate request type
    if (!REQUEST_TYPES.includes(requestType)) {
      return res.status(200).json({
        response_action: "errors",
        errors: {
          request_type_block: "Please select a valid request type.",
        },
      });
    }

    // Create the ticket
    const ticket = await createTicket({
      requestType,
      priority,
      propertyAddress,
      description,
      submitterName,
      submitterSlackId,
      status: "pending",
    });

    if (!ticket) {
      throw new Error("Failed to create ticket");
    }

    // Post channel notification (non-blocking)
    postChannelNotification({
      ticketId: ticket.ticketId,
      requestType: ticket.requestType,
      priority: ticket.priority,
      status: ticket.status,
      submitterName: ticket.submitterName,
      queuePosition: ticket.queuePosition,
    }).catch((e) =>
      logError({ source: "slack.interaction", message: `Notification failed: ${e.message}`, stack: e.stack })
    );

    // Close the modal
    return res.status(200).json({ response_action: "clear" });
  } catch (err: any) {
    await logError({
      source: "slack.interaction",
      message: err.message,
      stack: err.stack,
    });
    return res.status(200).json({
      response_action: "errors",
      errors: {
        request_type_block: "An error occurred. Please try again.",
      },
    });
  }
});

export { slackRouter };
