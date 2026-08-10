import { describe, expect, it, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Context Factories ────────────────────────────────────────────────────────

function makePublicCtx(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function makeAdminCtx(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "admin-user",
      email: "admin@mvt.com",
      name: "MVT Admin",
      loginMethod: "manus",
      role: "admin",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function makeUserCtx(): TrpcContext {
  return {
    user: {
      id: 2,
      openId: "regular-user",
      email: "user@mvt.com",
      name: "MVT User",
      loginMethod: "manus",
      role: "user",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

// ─── Ticket ID Validation ─────────────────────────────────────────────────────

const TICKET_ID_REGEX = /^MVT-[A-Z0-9]{8}-\d{3}$/;

describe("Ticket ID format validation", () => {
  it("accepts valid MVT ticket IDs", () => {
    expect(TICKET_ID_REGEX.test("MVT-AB12CD34-001")).toBe(true);
    expect(TICKET_ID_REGEX.test("MVT-AAAAAAAA-999")).toBe(true);
    expect(TICKET_ID_REGEX.test("MVT-12345678-042")).toBe(true);
  });

  it("rejects invalid ticket ID formats", () => {
    expect(TICKET_ID_REGEX.test("mvt-AB12CD34-001")).toBe(false);
    expect(TICKET_ID_REGEX.test("MVT-AB12CD3-001")).toBe(false);
    expect(TICKET_ID_REGEX.test("MVT-AB12CD34-1")).toBe(false);
    expect(TICKET_ID_REGEX.test("SM-AB12CD34-001")).toBe(false);
    expect(TICKET_ID_REGEX.test("")).toBe(false);
    expect(TICKET_ID_REGEX.test("MVT-AB12CD34")).toBe(false);
    expect(TICKET_ID_REGEX.test("MVT-AB12CD34-0001")).toBe(false);
  });
});

// ─── Public Endpoints ─────────────────────────────────────────────────────────

describe("tickets.metrics (public)", () => {
  it("returns the expected shape with numeric fields", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.tickets.metrics();
    expect(result).toHaveProperty("handled");
    expect(result).toHaveProperty("active");
    expect(typeof result.handled).toBe("number");
    expect(typeof result.active).toBe("number");
  });
});

describe("tickets.queueByStatus (public)", () => {
  it("returns counts for all five statuses", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.tickets.queueByStatus();
    expect(result).toHaveProperty("pending");
    expect(result).toHaveProperty("in_progress");
    expect(result).toHaveProperty("resolved");
    expect(result).toHaveProperty("closed");
    expect(result).toHaveProperty("cancelled");
    for (const val of Object.values(result)) {
      expect(typeof val).toBe("number");
    }
  });
});

describe("tickets.queueByPriority (public)", () => {
  it("returns counts for all four priority levels", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.tickets.queueByPriority();
    expect(result).toHaveProperty("urgent");
    expect(result).toHaveProperty("high");
    expect(result).toHaveProperty("medium");
    expect(result).toHaveProperty("low");
    for (const val of Object.values(result)) {
      expect(typeof val).toBe("number");
    }
  });
});

describe("tickets.maintenanceStatus (public)", () => {
  it("returns enabled boolean and message string", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const result = await caller.tickets.maintenanceStatus();
    expect(result).toHaveProperty("enabled");
    expect(typeof result.enabled).toBe("boolean");
    expect(result).toHaveProperty("message");
    expect(typeof result.message).toBe("string");
  });
});

describe("tickets.lookup (public) — invalid ID", () => {
  it("throws TRPC error for invalid ticket ID format", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.tickets.lookup({ ticketId: "INVALID-ID" })).rejects.toThrow();
  });

  it("throws for non-existent but validly formatted ticket ID", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.tickets.lookup({ ticketId: "MVT-ZZZZZZZZ-999" })).rejects.toThrow();
  });
});

// ─── Admin Auth Enforcement ───────────────────────────────────────────────────

describe("Admin procedures — auth enforcement", () => {
  it("adminList throws UNAUTHORIZED for unauthenticated caller", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.tickets.adminList(undefined)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("adminList throws FORBIDDEN for non-admin user", async () => {
    const caller = appRouter.createCaller(makeUserCtx());
    await expect(caller.tickets.adminList(undefined)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("adminList succeeds for admin user and returns an array", async () => {
    const caller = appRouter.createCaller(makeAdminCtx());
    const result = await caller.tickets.adminList(undefined);
    expect(Array.isArray(result)).toBe(true);
  });

  it("adminGetErrorLogs throws UNAUTHORIZED for unauthenticated caller", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.tickets.adminGetErrorLogs({ limit: 10 })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("adminSetMaintenanceMode throws UNAUTHORIZED for unauthenticated caller", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.tickets.adminSetMaintenanceMode({ enabled: false, message: "test" })
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

// ─── Survey Rating Validation ─────────────────────────────────────────────────

describe("survey.submit — rating range enforcement", () => {
  it("throws for rating below 1", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.survey.submit({ ticketId: "MVT-AAAAAAAA-001", rating: 0 })
    ).rejects.toThrow();
  });

  it("throws for rating above 5", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.survey.submit({ ticketId: "MVT-AAAAAAAA-001", rating: 6 })
    ).rejects.toThrow();
  });

  it("throws for non-integer rating", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(
      caller.survey.submit({ ticketId: "MVT-AAAAAAAA-001", rating: 2.5 })
    ).rejects.toThrow();
  });
});

// ─── Auth Logout ──────────────────────────────────────────────────────────────

describe("auth.logout", () => {
  it("clears session cookie and returns success", async () => {
    const clearedCookies: string[] = [];
    const ctx: TrpcContext = {
      user: {
        id: 1,
        openId: "test-user",
        email: "test@mvt.com",
        name: "Test",
        loginMethod: "manus",
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
      },
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: {
        clearCookie: (name: string) => clearedCookies.push(name),
      } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    const result = await caller.auth.logout();
    expect(result).toEqual({ success: true });
    expect(clearedCookies.length).toBe(1);
  });
});

// ─── Ticket Detail Lookup ─────────────────────────────────────────────────────

describe("tickets.lookup (public) — detail shape", () => {
  it("returns all expected fields for a valid format ID (not found throws)", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    // A validly formatted ID that doesn't exist should throw NOT_FOUND
    const err = await caller.tickets.lookup({ ticketId: "MVT-TESTTEST-001" }).catch((e) => e);
    expect(err).toBeDefined();
    expect(err.code).toBe("NOT_FOUND");
  });

  it("throws BAD_REQUEST for lowercase prefix", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const err = await caller.tickets.lookup({ ticketId: "mvt-TESTTEST-001" }).catch((e) => e);
    expect(err.code).toBe("BAD_REQUEST");
  });

  it("throws BAD_REQUEST for missing segment", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    const err = await caller.tickets.lookup({ ticketId: "MVT-TESTTEST" }).catch((e) => e);
    expect(err.code).toBe("BAD_REQUEST");
  });
});

// ─── Weekly Digest Stats ──────────────────────────────────────────────────────

describe("getWeeklyDigestStats (db helper)", () => {
  it("returns the expected numeric shape", async () => {
    const { getWeeklyDigestStats } = await import("./db");
    const stats = await getWeeklyDigestStats();
    expect(stats).toHaveProperty("opened");
    expect(stats).toHaveProperty("resolved");
    expect(typeof stats.opened).toBe("number");
    expect(typeof stats.resolved).toBe("number");
    // avgSatisfaction is null or a string
    expect(stats.avgSatisfaction === null || typeof stats.avgSatisfaction === "string").toBe(true);
  });
});

// ─── Admin Survey List ────────────────────────────────────────────────────────

describe("survey.adminList — auth enforcement", () => {
  it("throws UNAUTHORIZED for unauthenticated caller", async () => {
    const caller = appRouter.createCaller(makePublicCtx());
    await expect(caller.survey.adminList()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("throws FORBIDDEN for non-admin user", async () => {
    const caller = appRouter.createCaller(makeUserCtx());
    await expect(caller.survey.adminList()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("returns array for admin user", async () => {
    const caller = appRouter.createCaller(makeAdminCtx());
    const result = await caller.survey.adminList();
    expect(Array.isArray(result)).toBe(true);
  });
});
