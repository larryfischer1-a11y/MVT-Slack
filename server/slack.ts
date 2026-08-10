/**
 * Slack API helper utilities for MVT Listing Ticketing System.
 * All Slack communication flows through these helpers so errors are centrally logged.
 */
import { logError } from "./db";

const SLACK_BOT_TOKEN = process.env.SLACK_BOT_TOKEN;
// Confirmed channel ID for #listing-team-secure (verified via Slack workspace lookup)
const SLACK_CHANNEL = process.env.SLACK_CHANNEL_ID ?? process.env.SLACK_CHANNEL ?? "C05VD4B7S3V";

export const LISTING_CHANNEL_NAME = "listing-team-secure";
export const LISTING_CHANNEL_ID = "C05VD4B7S3V";

export const REQUEST_TYPES = [
  "Create a Listing",
  "Listing Photo Shoot Request",
  "Listing Post Up",
  "Listing Post Down",
  "Listing Management",
  "Closed Listing",
  "Cancelled Listing",
] as const;

export type RequestType = (typeof REQUEST_TYPES)[number];

async function slackApi(endpoint: string, body: unknown): Promise<any> {
  if (!SLACK_BOT_TOKEN) {
    await logError({ source: "slack", message: "SLACK_BOT_TOKEN not configured" });
    throw new Error("SLACK_BOT_TOKEN not configured");
  }
  try {
    const res = await fetch(`https://slack.com/api/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        Authorization: `Bearer ${SLACK_BOT_TOKEN}`,
      },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!data.ok) {
      await logError({
        source: "slack",
        message: `Slack API error on ${endpoint}: ${data.error}`,
        context: JSON.stringify(data),
      });
    }
    return data;
  } catch (err: any) {
    await logError({
      source: "slack",
      message: `Slack fetch failed on ${endpoint}: ${err.message}`,
      stack: err.stack,
    });
    throw err;
  }
}

export async function openTicketModal(triggerId: string) {
  return slackApi("views.open", {
    trigger_id: triggerId,
    view: {
      type: "modal",
      callback_id: "mvt_ticket_modal",
      title: { type: "plain_text", text: "MVT Listing Request" },
      submit: { type: "plain_text", text: "Submit Request" },
      close: { type: "plain_text", text: "Cancel" },
      blocks: [
        {
          type: "input",
          block_id: "request_type_block",
          label: { type: "plain_text", text: "Request Type" },
          element: {
            type: "static_select",
            action_id: "request_type",
            placeholder: { type: "plain_text", text: "Select a request type" },
            options: REQUEST_TYPES.map((rt) => ({
              text: { type: "plain_text", text: rt },
              value: rt,
            })),
          },
        },
        {
          type: "input",
          block_id: "priority_block",
          label: { type: "plain_text", text: "Priority" },
          element: {
            type: "static_select",
            action_id: "priority",
            initial_option: { text: { type: "plain_text", text: "Medium" }, value: "medium" },
            options: [
              { text: { type: "plain_text", text: "Urgent" }, value: "urgent" },
              { text: { type: "plain_text", text: "High" }, value: "high" },
              { text: { type: "plain_text", text: "Medium" }, value: "medium" },
              { text: { type: "plain_text", text: "Low" }, value: "low" },
            ],
          },
        },
        {
          type: "input",
          block_id: "property_block",
          label: { type: "plain_text", text: "Property Address" },
          element: {
            type: "plain_text_input",
            action_id: "property_address",
            placeholder: { type: "plain_text", text: "123 Main St, Tampa, FL 33601" },
          },
          optional: true,
        },
        {
          type: "input",
          block_id: "description_block",
          label: { type: "plain_text", text: "Description / Notes" },
          element: {
            type: "plain_text_input",
            action_id: "description",
            multiline: true,
            placeholder: { type: "plain_text", text: "Provide any additional details..." },
          },
          optional: true,
        },
      ],
    },
  });
}

export async function postChannelNotification(ticket: {
  ticketId: string;
  requestType: string;
  priority: string;
  status: string;
  submitterName: string | null | undefined;
  queuePosition: number | null | undefined;
}) {
  const priorityEmoji: Record<string, string> = {
    urgent: "🔴",
    high: "🟠",
    medium: "🟡",
    low: "🟢",
  };
  const statusEmoji: Record<string, string> = {
    pending: "⏳",
    in_progress: "🔧",
    resolved: "✅",
    closed: "🔒",
    cancelled: "❌",
  };
  const emoji = priorityEmoji[ticket.priority] ?? "⚪";
  const sEmoji = statusEmoji[ticket.status] ?? "⚪";
  return slackApi("chat.postMessage", {
    channel: SLACK_CHANNEL,
    text: `New MVT Listing Request: ${ticket.ticketId}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "🏠 New MVT Listing Request" },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Ticket ID:*\n\`${ticket.ticketId}\`` },
          { type: "mrkdwn", text: `*Request Type:*\n${ticket.requestType}` },
          { type: "mrkdwn", text: `*Priority:*\n${emoji} ${ticket.priority.toUpperCase()}` },
          { type: "mrkdwn", text: `*Status:*\n${sEmoji} ${ticket.status.replace("_", " ").toUpperCase()}` },
          { type: "mrkdwn", text: `*Submitted By:*\n${ticket.submitterName ?? "Unknown"}` },
          { type: "mrkdwn", text: `*Queue Position:*\n#${ticket.queuePosition ?? 1}` },
        ],
      },
      { type: "divider" },
    ],
  });
}

export async function postCompletionNotification(ticket: {
  ticketId: string;
  requestType: string;
  priority: string;
  status: string;
  submitterName: string | null | undefined;
  queuePosition: number | null | undefined;
}) {
  return slackApi("chat.postMessage", {
    channel: SLACK_CHANNEL,
    text: `Ticket ${ticket.ticketId} has been resolved.`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: "✅ MVT Listing Request Resolved" },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Ticket ID:*\n\`${ticket.ticketId}\`` },
          { type: "mrkdwn", text: `*Request Type:*\n${ticket.requestType}` },
          { type: "mrkdwn", text: `*Priority:*\n${ticket.priority.toUpperCase()}` },
          { type: "mrkdwn", text: `*Status:*\n✅ RESOLVED` },
          { type: "mrkdwn", text: `*Submitted By:*\n${ticket.submitterName ?? "Unknown"}` },
          { type: "mrkdwn", text: `*Queue Position:*\n#${ticket.queuePosition ?? 1}` },
        ],
      },
    ],
  });
}

export async function sendSurveyDm(
  slackUserId: string,
  ticketId: string,
  portalUrl: string
) {
  const surveyUrl = `${portalUrl}/survey/${ticketId}`;
  return slackApi("chat.postMessage", {
    channel: slackUserId,
    text: `Your request ${ticketId} has been resolved! Please take a moment to rate your experience.`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Your MVT Listing request \`${ticketId}\` has been resolved!*\n\nWe'd love your feedback. Please take 30 seconds to rate your experience.`,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Rate Your Experience ⭐" },
            url: surveyUrl,
            style: "primary",
          },
        ],
      },
    ],
  });
}

/**
 * Post an agent's clarifying comment to the Slack channel referencing the ticket.
 */
export async function postAgentComment(
  ticket: { ticketId: string; submitterName: string | null | undefined },
  body: string,
  authorName: string
) {
  return slackApi("chat.postMessage", {
    channel: SLACK_CHANNEL,
    text: `Agent question on ticket \`${ticket.ticketId}\`: ${body}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Agent Question -- \`${ticket.ticketId}\`*\n*From:* ${authorName}\n\n${body}`,
        },
      },
    ],
  });
}

/**
 * Post an admin/team reply to the Slack channel referencing the ticket.
 */
export async function postAdminReply(
  ticket: { ticketId: string },
  body: string,
  authorName: string
) {
  return slackApi("chat.postMessage", {
    channel: SLACK_CHANNEL,
    text: `Team reply on ticket \`${ticket.ticketId}\`: ${body}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Team Reply -- \`${ticket.ticketId}\`*\n*From:* ${authorName}\n\n${body}`,
        },
      },
    ],
  });
}

export async function testSlackConnection(): Promise<{ ok: boolean; botName?: string; error?: string }> {
  try {
    const authResult = await slackApi("auth.test", {});
    if (!authResult.ok) return { ok: false, error: authResult.error };
    // Post a test message
    const msgResult = await slackApi("chat.postMessage", {
      channel: SLACK_CHANNEL,
      text: "🔧 MVT Listing Ticketing System — connection test successful.",
    });
    return { ok: msgResult.ok, botName: authResult.user, error: msgResult.error };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

export async function checkSlackBotStatus(): Promise<{ ok: boolean; botName?: string; error?: string }> {
  try {
    const result = await slackApi("auth.test", {});
    return { ok: result.ok, botName: result.user, error: result.error };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}

/**
 * Send a DM to the ticket submitter whenever an admin changes the ticket status.
 * Called for every status transition except the initial creation.
 */
export async function sendStatusChangeDm(
  slackUserId: string,
  ticketId: string,
  newStatus: string,
  portalUrl: string
) {
  const statusLabel: Record<string, string> = {
    pending: "Pending",
    in_progress: "In Progress",
    resolved: "Resolved",
    closed: "Closed",
    cancelled: "Cancelled",
  };
  const statusEmoji: Record<string, string> = {
    pending: "⏳",
    in_progress: "🔧",
    resolved: "✅",
    closed: "🔒",
    cancelled: "❌",
  };
  const label = statusLabel[newStatus] ?? newStatus.toUpperCase();
  const emoji = statusEmoji[newStatus] ?? "⚪";
  const detailUrl = `${portalUrl}/ticket/${ticketId}`;
  return slackApi("chat.postMessage", {
    channel: slackUserId,
    text: `Your MVT Listing request ${ticketId} status has been updated to ${label}.`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${emoji} *Your MVT Listing request \`${ticketId}\` has been updated.*\n\n*New Status:* ${emoji} ${label}`,
        },
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "View Ticket Details" },
            url: detailUrl,
            style: "primary",
          },
        ],
      },
    ],
  });
}

/**
 * Post the weekly digest summary to #listing-team-secure.
 */
export async function postWeeklyDigest(stats: {
  opened: number;
  resolved: number;
  avgSatisfaction: string | null;
  weekLabel: string;
}) {
  const satDisplay = stats.avgSatisfaction ? `${stats.avgSatisfaction}/5 ⭐` : "N/A";
  return slackApi("chat.postMessage", {
    channel: SLACK_CHANNEL,
    text: `MVT Listing Team — Weekly Digest for ${stats.weekLabel}`,
    blocks: [
      {
        type: "header",
        text: { type: "plain_text", text: `📊 MVT Listing Weekly Digest — ${stats.weekLabel}` },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Tickets Opened:*\n${stats.opened}` },
          { type: "mrkdwn", text: `*Tickets Resolved:*\n${stats.resolved}` },
          { type: "mrkdwn", text: `*Avg Satisfaction:*\n${satDisplay}` },
        ],
      },
      {
        type: "context",
        elements: [
          { type: "mrkdwn", text: "Military Veteran Team — Listing Operations Command Center" },
        ],
      },
    ],
  });
}
