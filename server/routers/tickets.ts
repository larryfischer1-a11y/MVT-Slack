import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createTicket,
  getActiveTickets,
  getErrorLogs,
  getMaintenanceStatus,
  getMetrics,
  getQueueByPriority,
  getQueueByStatus,
  getResolvedTickets,
  getTicketById,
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
});
