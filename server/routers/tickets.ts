import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  addTicketMessage,
  createTicket,
  getActiveTickets,
  getErrorLogs,
  getMaintenanceStatus,
  getMetrics,
  getQueueByPriority,
  getQueueByStatus,
  getResolvedTickets,
  getTicketById,
  getTicketMessages,
  listTickets,
  setSetting,
  updateTicketStatus,
  logError,
  getDb,
} from "../db";
import { TICKET_ID_REGEX } from "../db";
import { checkSlackBotStatus, testSlackConnection } from "../slack";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

export const ticketsRouter = router({
  // ── Public ────────────────────────────────────────────────────────────────

  lookup: publicProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ input }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid ticket ID format. Expected: MVT-XXXXXXXX-XXX",
        });
      }
      const ticket = await getTicketById(input.ticketId);
      if (!ticket) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      }
      return ticket;
    }),

  metrics: publicProcedure.query(async () => {
    return getMetrics();
  }),

  queueByStatus: publicProcedure.query(async () => {
    return getQueueByStatus();
  }),

  queueByPriority: publicProcedure.query(async () => {
    return getQueueByPriority();
  }),

  activeList: publicProcedure.query(async () => {
    return getActiveTickets();
  }),

  resolvedList: publicProcedure.query(async () => {
    return getResolvedTickets(20);
  }),

  maintenanceStatus: publicProcedure.query(async () => {
    return getMaintenanceStatus();
  }),

  // ── Public Comment Feed ───────────────────────────────────────────────────

  /**
   * Get all non-internal messages for a ticket (visible to agents on the public page).
   */
  getMessages: publicProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ input }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid ticket ID format" });
      }
      const ticket = await getTicketById(input.ticketId);
      if (!ticket) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      }
      const messages = await getTicketMessages(input.ticketId);
      // Agents only see non-internal messages
      return messages.filter((m) => !m.isInternal);
    }),

  /**
   * Agent posts a clarifying question or comment on their ticket.
   * No login required — ticket ID is the auth token.
   */
  addAgentMessage: publicProcedure
    .input(
      z.object({
        ticketId: z.string(),
        body: z.string().min(1).max(2000),
        authorName: z.string().max(255).optional(),
      })
    )
    .mutation(async ({ input }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid ticket ID format" });
      }
      const ticket = await getTicketById(input.ticketId);
      if (!ticket) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      }
      if (ticket.status === "resolved" || ticket.status === "closed" || ticket.status === "cancelled") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Cannot add messages to a closed or resolved ticket.",
        });
      }

      const msg = await addTicketMessage({
        ticketId: input.ticketId,
        authorRole: "agent",
        authorName: input.authorName ?? ticket.submitterName ?? "Agent",
        body: input.body,
        isInternal: 0,
      });

      // Notify the team in Slack if the ticket has a thread
      try {
        const { postAgentComment } = await import("../slack");
        await postAgentComment(ticket, input.body, input.authorName ?? ticket.submitterName ?? "Agent");
      } catch (e: any) {
        await logError({
          source: "tickets.addAgentMessage",
          message: `Slack notification failed: ${e.message}`,
          stack: e.stack,
        });
      }

      return msg;
    }),

  // ── Admin ─────────────────────────────────────────────────────────────────

  adminList: adminProcedure
    .input(
      z.object({
        status: z.string().optional(),
        priority: z.string().optional(),
      }).optional()
    )
    .query(async ({ input }) => {
      return listTickets(input);
    }),

  adminUpdateStatus: adminProcedure
    .input(
      z.object({
        ticketId: z.string(),
        status: z.enum(["pending", "in_progress", "resolved", "closed", "cancelled"]),
        assignedTo: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const ticket = await updateTicketStatus(input.ticketId, input.status, input.assignedTo);
      if (!ticket) throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      // Send DM to submitter on every status change
      if (ticket.submitterSlackId) {
        try {
          const { sendStatusChangeDm, sendSurveyDm, postCompletionNotification } = await import("../slack");
          const portalUrl = process.env.PORTAL_URL ?? "https://mvt-listing-tickets.manus.space";
          // Always send a status-change DM
          await sendStatusChangeDm(ticket.submitterSlackId, ticket.ticketId, input.status, portalUrl);
          // If resolved, also send survey DM and post completion notification
          if (input.status === "resolved") {
            await postCompletionNotification(ticket as any);
            await sendSurveyDm(ticket.submitterSlackId, ticket.ticketId, portalUrl);
          }
        } catch (e: any) {
          await logError({ source: "admin.updateStatus", message: `Slack DM failed: ${e.message}`, stack: e.stack });
        }
      }
      return ticket;
    }),

  adminAssign: adminProcedure
    .input(z.object({ ticketId: z.string(), assignedTo: z.string() }))
    .mutation(async ({ input }) => {
      return updateTicketStatus(input.ticketId, "in_progress", input.assignedTo);
    }),

  adminGetMaintenanceMode: adminProcedure.query(async () => {
    return getMaintenanceStatus();
  }),

  adminSetMaintenanceMode: adminProcedure
    .input(z.object({ enabled: z.boolean(), message: z.string().optional() }))
    .mutation(async ({ input }) => {
      await setSetting("maintenance_mode", String(input.enabled));
      if (input.message) await setSetting("maintenance_message", input.message);
      return { success: true };
    }),

  adminHealthCheck: adminProcedure.query(async () => {
    let dbOk = false;
    let dbError: string | undefined;
    try {
      const db = await getDb();
      if (db) {
        await db.execute("SELECT 1");
        dbOk = true;
      } else {
        dbError = "Database connection not available";
      }
    } catch (e: any) {
      dbError = e.message;
    }
    const slackStatus = await checkSlackBotStatus();
    return { db: { ok: dbOk, error: dbError }, slack: slackStatus };
  }),

  adminTestSlack: adminProcedure.mutation(async () => {
    return testSlackConnection();
  }),

  adminGetErrorLogs: adminProcedure
    .input(z.object({ limit: z.number().min(1).max(500).optional() }).optional())
    .query(async ({ input }) => {
      return getErrorLogs(input?.limit ?? 100);
    }),

  /**
   * Admin/team posts a reply to an agent on a ticket.
   * Saves to DB and also posts to the Slack channel thread.
   */
  adminAddMessage: adminProcedure
    .input(
      z.object({
        ticketId: z.string(),
        body: z.string().min(1).max(2000),
        isInternal: z.boolean().optional().default(false),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid ticket ID format" });
      }
      const ticket = await getTicketById(input.ticketId);
      if (!ticket) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      }

      const authorName = ctx.user.name ?? ctx.user.email ?? "Team Member";

      const msg = await addTicketMessage({
        ticketId: input.ticketId,
        authorRole: "admin",
        authorName,
        body: input.body,
        isInternal: input.isInternal ? 1 : 0,
      });

      // Post to Slack channel thread if not internal
      if (!input.isInternal) {
        try {
          const { postAdminReply } = await import("../slack");
          await postAdminReply(ticket, input.body, authorName);
        } catch (e: any) {
          await logError({
            source: "tickets.adminAddMessage",
            message: `Slack reply failed: ${e.message}`,
            stack: e.stack,
          });
        }
      }

      return msg;
    }),

  /**
   * Get all messages for a ticket (admin sees internal notes too).
   */
  adminGetMessages: adminProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ input }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid ticket ID format" });
      }
      return getTicketMessages(input.ticketId);
    }),
});
