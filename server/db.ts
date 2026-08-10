import { and, avg, count, desc, eq, gte, lte, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  errorLogs,
  InsertErrorLog,
  InsertSurvey,
  InsertTicket,
  InsertTicketMessage,
  InsertUser,
  surveys,
  systemSettings,
  ticketMessages,
  tickets,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── Users ───────────────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Ticket Helpers ──────────────────────────────────────────────────────────

export const TICKET_ID_REGEX = /^MVT-[A-Z0-9]{8}-\d{3}$/;

export function generateTicketId(sequence: number): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let random = "";
  for (let i = 0; i < 8; i++) random += chars[Math.floor(Math.random() * chars.length)];
  const seq = String(sequence % 1000).padStart(3, "0");
  return `MVT-${random}-${seq}`;
}

export async function createTicket(data: Omit<InsertTicket, "ticketId" | "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [activeCount] = await db
    .select({ count: count() })
    .from(tickets)
    .where(eq(tickets.status, "pending"));
  const queuePos = (activeCount?.count ?? 0) + 1;
  const [totalCount] = await db.select({ count: count() }).from(tickets);
  const seq = (totalCount?.count ?? 0) + 1;
  const ticketId = generateTicketId(seq);
  await db.insert(tickets).values({ ...data, ticketId, queuePosition: queuePos });
  const [created] = await db.select().from(tickets).where(eq(tickets.ticketId, ticketId)).limit(1);
  return created;
}

export async function getTicketById(ticketId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tickets).where(eq(tickets.ticketId, ticketId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function listTickets(filters?: { status?: string; priority?: string }) {
  const db = await getDb();
  if (!db) return [];
  let query = db.select().from(tickets).$dynamic();
  if (filters?.status) query = query.where(eq(tickets.status, filters.status as any));
  return query.orderBy(desc(tickets.createdAt));
}

export async function updateTicketStatus(
  ticketId: string,
  status: "pending" | "in_progress" | "resolved" | "closed" | "cancelled",
  assignedTo?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Record<string, unknown> = { status };
  if (status === "resolved" || status === "closed" || status === "cancelled") {
    updateData.resolvedAt = new Date();
  }
  if (assignedTo !== undefined) updateData.assignedTo = assignedTo;
  await db.update(tickets).set(updateData as any).where(eq(tickets.ticketId, ticketId));
  return getTicketById(ticketId);
}

export async function getActiveTickets() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tickets)
    .where(eq(tickets.status, "pending"))
    .orderBy(
      sql`FIELD(${tickets.priority}, 'urgent', 'high', 'medium', 'low')`,
      tickets.createdAt
    );
}

export async function getResolvedTickets(limit = 20) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tickets)
    .where(eq(tickets.status, "resolved"))
    .orderBy(desc(tickets.resolvedAt))
    .limit(limit);
}

export async function getQueueByStatus() {
  const db = await getDb();
  if (!db) return { pending: 0, in_progress: 0, resolved: 0, closed: 0, cancelled: 0 };
  const rows = await db
    .select({ status: tickets.status, count: count() })
    .from(tickets)
    .groupBy(tickets.status);
  const result: Record<string, number> = { pending: 0, in_progress: 0, resolved: 0, closed: 0, cancelled: 0 };
  for (const row of rows) result[row.status] = row.count;
  return result;
}

export async function getQueueByPriority() {
  const db = await getDb();
  if (!db) return { urgent: 0, high: 0, medium: 0, low: 0 };
  const rows = await db
    .select({ priority: tickets.priority, count: count() })
    .from(tickets)
    .where(eq(tickets.status, "pending"))
    .groupBy(tickets.priority);
  const result: Record<string, number> = { urgent: 0, high: 0, medium: 0, low: 0 };
  for (const row of rows) result[row.priority] = row.count;
  return result;
}

export async function getMetrics() {
  const db = await getDb();
  if (!db) return { handled: 0, active: 0, avgTurnaround: null, satisfaction: null };
  const [handled] = await db.select({ count: count() }).from(tickets).where(
    sql`${tickets.status} IN ('resolved', 'closed')`
  );
  const [active] = await db.select({ count: count() }).from(tickets).where(
    sql`${tickets.status} IN ('pending', 'in_progress')`
  );
  // Avg turnaround in hours for resolved tickets
  const [turnaround] = await db
    .select({
      avg: sql<number>`AVG(TIMESTAMPDIFF(HOUR, ${tickets.createdAt}, ${tickets.resolvedAt}))`,
    })
    .from(tickets)
    .where(sql`${tickets.resolvedAt} IS NOT NULL`);
  const [satisfaction] = await db
    .select({ avg: avg(surveys.rating) })
    .from(surveys);
  return {
    handled: handled?.count ?? 0,
    active: active?.count ?? 0,
    avgTurnaround: turnaround?.avg ?? null,
    satisfaction: satisfaction?.avg ? Number(satisfaction.avg).toFixed(1) : null,
  };
}

// ─── Ticket Message Helpers ──────────────────────────────────────────────────

export async function addTicketMessage(data: InsertTicketMessage) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(ticketMessages).values(data);
  const [msg] = await db
    .select()
    .from(ticketMessages)
    .where(eq(ticketMessages.ticketId, data.ticketId))
    .orderBy(desc(ticketMessages.createdAt))
    .limit(1);
  return msg;
}

export async function getTicketMessages(ticketId: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(ticketMessages)
    .where(eq(ticketMessages.ticketId, ticketId))
    .orderBy(ticketMessages.createdAt);
}

// ─── Survey Helpers ──────────────────────────────────────────────────────────

export async function createSurvey(data: InsertSurvey) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(surveys).values(data);
}

export async function getSurveyByTicketId(ticketId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(surveys).where(eq(surveys.ticketId, ticketId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export async function listSurveys() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(surveys).orderBy(desc(surveys.submittedAt));
}

// ─── Error Log Helpers ───────────────────────────────────────────────────────

export async function logError(data: InsertErrorLog) {
  try {
    const db = await getDb();
    if (!db) { console.error("[ErrorLog] DB unavailable:", data.message); return; }
    await db.insert(errorLogs).values(data);
  } catch (e) {
    console.error("[ErrorLog] Failed to write error log:", e);
  }
}

export async function getErrorLogs(limit = 100) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(errorLogs).orderBy(desc(errorLogs.createdAt)).limit(limit);
}

// ─── System Settings Helpers ─────────────────────────────────────────────────

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(systemSettings).where(eq(systemSettings.key, key)).limit(1);
  return result.length > 0 ? (result[0]?.value ?? null) : null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db
    .insert(systemSettings)
    .values({ key, value })
    .onDuplicateKeyUpdate({ set: { value } });
}

export async function getMaintenanceStatus() {
  const mode = await getSetting("maintenance_mode");
  const message = await getSetting("maintenance_message");
  return {
    enabled: mode === "true",
    message: message ?? "System is under maintenance.",
  };
}

// ─── Weekly Digest Stats ─────────────────────────────────────────────────────

/**
 * Returns ticket and survey stats for the past 7 days, used by the weekly digest cron.
 */
export async function getWeeklyDigestStats() {
  const db = await getDb();
  if (!db) return { opened: 0, resolved: 0, avgSatisfaction: null };

  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [openedRow] = await db
    .select({ count: count() })
    .from(tickets)
    .where(gte(tickets.createdAt, oneWeekAgo));

  const [resolvedRow] = await db
    .select({ count: count() })
    .from(tickets)
    .where(
      sql`${tickets.status} IN ('resolved', 'closed') AND ${tickets.resolvedAt} >= ${oneWeekAgo}`
    );

  const [satisfactionRow] = await db
    .select({ avg: avg(surveys.rating) })
    .from(surveys)
    .where(gte(surveys.submittedAt, oneWeekAgo));

  return {
    opened: openedRow?.count ?? 0,
    resolved: resolvedRow?.count ?? 0,
    avgSatisfaction: satisfactionRow?.avg ? Number(satisfactionRow.avg).toFixed(2) : null,
  };
}
