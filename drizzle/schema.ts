import {
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// ─── Users ───────────────────────────────────────────────────────────────────

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Tickets ─────────────────────────────────────────────────────────────────

export const tickets = mysqlTable("tickets", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: varchar("ticketId", { length: 32 }).notNull().unique(),
  requestType: mysqlEnum("requestType", [
    "Create a Listing",
    "Listing Photo Shoot Request",
    "Listing Post Up",
    "Listing Post Down",
    "Listing Management",
    "Closed Listing",
    "Cancelled Listing",
  ]).notNull(),
  priority: mysqlEnum("priority", ["urgent", "high", "medium", "low"])
    .default("medium")
    .notNull(),
  status: mysqlEnum("status", ["pending", "in_progress", "resolved", "closed", "cancelled"])
    .default("pending")
    .notNull(),
  submitterName: varchar("submitterName", { length: 255 }),
  submitterSlackId: varchar("submitterSlackId", { length: 64 }),
  assignedTo: varchar("assignedTo", { length: 255 }),
  description: text("description"),
  propertyAddress: varchar("propertyAddress", { length: 500 }),
  queuePosition: int("queuePosition").default(0),
  resolvedAt: timestamp("resolvedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Ticket = typeof tickets.$inferSelect;
export type InsertTicket = typeof tickets.$inferInsert;

// ─── Surveys ─────────────────────────────────────────────────────────────────

export const surveys = mysqlTable("surveys", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: varchar("ticketId", { length: 32 }).notNull(),
  rating: int("rating").notNull(),
  comment: text("comment"),
  submittedAt: timestamp("submittedAt").defaultNow().notNull(),
});

export type Survey = typeof surveys.$inferSelect;
export type InsertSurvey = typeof surveys.$inferInsert;

// ─── Ticket Messages ────────────────────────────────────────────────────────

export const ticketMessages = mysqlTable("ticket_messages", {
  id: int("id").autoincrement().primaryKey(),
  ticketId: varchar("ticketId", { length: 32 }).notNull(),
  authorRole: mysqlEnum("authorRole", ["agent", "admin"]).notNull(),
  authorName: varchar("authorName", { length: 255 }),
  body: text("body").notNull(),
  isInternal: int("isInternal").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type TicketMessage = typeof ticketMessages.$inferSelect;
export type InsertTicketMessage = typeof ticketMessages.$inferInsert;

// ─── Error Logs ──────────────────────────────────────────────────────────────

export const errorLogs = mysqlTable("error_logs", {
  id: int("id").autoincrement().primaryKey(),
  source: varchar("source", { length: 128 }).notNull(),
  message: text("message").notNull(),
  stack: text("stack"),
  context: text("context"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ErrorLog = typeof errorLogs.$inferSelect;
export type InsertErrorLog = typeof errorLogs.$inferInsert;

// ─── System Settings ─────────────────────────────────────────────────────────

export const systemSettings = mysqlTable("system_settings", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 128 }).notNull().unique(),
  value: text("value"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SystemSetting = typeof systemSettings.$inferSelect;
export type InsertSystemSetting = typeof systemSettings.$inferInsert;
