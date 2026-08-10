/**
 * Express handlers for Heartbeat cron callbacks.
 * All paths MUST start with /api/scheduled/ per the Heartbeat SDK contract.
 */
import type { Request, Response } from "express";
import { getWeeklyDigestStats } from "./db";
import { postWeeklyDigest } from "./slack";
import { sdk } from "./_core/sdk";

/**
 * POST /api/scheduled/weekly-digest
 * Fires every Monday at 9:00 AM UTC via Heartbeat cron.
 * Posts a weekly summary to #listing-team-secure.
 */
export async function weeklyDigestHandler(req: Request, res: Response) {
  try {
    // Authenticate the cron caller — rejects non-cron requests
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron) {
      return res.status(403).json({ error: "cron-only endpoint" });
    }

    const stats = await getWeeklyDigestStats();

    // Build a human-readable week label (e.g. "Jul 21 – Jul 28, 2026")
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const weekLabel = `${fmt(weekAgo)} – ${fmt(now)}`;

    await postWeeklyDigest({
      opened: stats.opened,
      resolved: stats.resolved,
      avgSatisfaction: stats.avgSatisfaction,
      weekLabel,
    });

    return res.json({
      ok: true,
      weekLabel,
      opened: stats.opened,
      resolved: stats.resolved,
      avgSatisfaction: stats.avgSatisfaction,
    });
  } catch (err: any) {
    console.error("[weekly-digest] Error:", err);
    return res.status(500).json({
      error: err.message,
      stack: err.stack,
      context: { url: req.url },
      timestamp: new Date().toISOString(),
    });
  }
}
