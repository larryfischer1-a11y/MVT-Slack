import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createSurvey, getSurveyByTicketId, getTicketById, listSurveys } from "../db";
import { TICKET_ID_REGEX } from "../db";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";

const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({ ctx });
});

export const surveyRouter = router({
  submit: publicProcedure
    .input(
      z.object({
        ticketId: z.string(),
        rating: z.number().int().min(1).max(5),
        comment: z.string().max(1000).optional(),
      })
    )
    .mutation(async ({ input }) => {
      if (!TICKET_ID_REGEX.test(input.ticketId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid ticket ID format" });
      }
      const ticket = await getTicketById(input.ticketId);
      if (!ticket) throw new TRPCError({ code: "NOT_FOUND", message: "Ticket not found" });
      const existing = await getSurveyByTicketId(input.ticketId);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Survey already submitted for this ticket" });
      await createSurvey({
        ticketId: input.ticketId,
        rating: input.rating,
        comment: input.comment,
      });
      return { success: true };
    }),

  getByTicketId: publicProcedure
    .input(z.object({ ticketId: z.string() }))
    .query(async ({ input }) => {
      return getSurveyByTicketId(input.ticketId);
    }),

  adminList: adminProcedure.query(async () => {
    return listSurveys();
  }),
});

