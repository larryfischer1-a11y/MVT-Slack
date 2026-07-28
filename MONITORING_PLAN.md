# MVT Listing Ticketing System — Monitoring Plan

**Classification:** Internal Operations Document
**Owner:** Larry Fischer, Founder and CEO, Fair Stack Technologies
**Team:** MVT Listing Team
**Channel:** #listing-team-secure
**Revision Date:** 2026-07-28

---

## 1. System Overview

The MVT Listing Ticketing System is a Slack-integrated, full-stack web application that manages listing operation requests for the Military Veteran Team. Requests are submitted via the `/ticket` slash command in the `#listing-team-secure` Slack channel. The system creates structured tickets, routes them through a queue, and collects satisfaction feedback upon resolution.

### Request Types Supported

| # | Request Type |
|---|---|
| 1 | Create a Listing |
| 2 | Listing Photo Shoot Request |
| 3 | Listing Post Up |
| 4 | Listing Post Down |
| 5 | Listing Management |
| 6 | Closed Listing |
| 7 | Cancelled Listing |

---

## 2. Slack Integration Details

| Parameter | Value |
|---|---|
| Slash Command | `/ticket` |
| Restricted Channel | `#listing-team-secure` |
| Command Endpoint | `POST /api/slack/command` |
| Interaction Endpoint | `POST /api/slack/interaction` |
| Bot Token Env Var | `SLACK_BOT_TOKEN` |
| Signing Secret Env Var | `SLACK_SIGNING_SECRET` |
| Channel ID Env Var | `SLACK_CHANNEL_ID` |
| Request Verification | HMAC-SHA256 signature validation on every inbound request |

### Two-Way Connection Test

The Admin Dashboard Health tab provides a live Slack connection test. Clicking "TEST SLACK CONNECTION" sends a test message to the configured channel and returns the bot name and workspace confirmation. This validates both inbound (slash command receipt) and outbound (message posting) connectivity.

---

## 3. Success Criteria

A healthy system meets all of the following conditions:

- The `/ticket` slash command responds with a modal within 3 seconds in `#listing-team-secure`.
- Ticket creation posts a channel notification with ticket ID, type, priority, status, submitter, and queue position.
- The public portal loads within 2 seconds and metrics refresh every 2 minutes.
- Admin dashboard loads and displays the ticket queue for authenticated admin users.
- Survey DMs are delivered to the submitter within 60 seconds of ticket resolution.
- All 18 Vitest tests pass on every deployment.
- Database query latency stays below 500ms for all tRPC procedures.

---

## 4. Failure Conditions and Alerts

| Failure | Symptom | Severity |
|---|---|---|
| Slack bot token invalid or expired | `/ticket` returns "dispatch_failed" in Slack | Critical |
| Slack signing secret mismatch | All inbound Slack requests return 401 | Critical |
| Database connection failure | Public portal shows 0 metrics; admin queue empty | Critical |
| Wrong channel restriction | `/ticket` responds with channel restriction error | High |
| Survey DM delivery failure | Logged in error_logs table with source "survey_dm" | Medium |
| Maintenance mode left on | Public portal shows maintenance banner; lookup disabled | Medium |
| Admin auth failure | Admin dashboard shows "Access Denied" for valid admin | High |

---

## 5. Health Checks

### Automated (Admin Dashboard)

Navigate to `/admin` and select the **Health** tab. The system runs two checks:

1. **Database:** Executes a live count query against the tickets table. Returns "Connected" or the error message.
2. **Slack Bot:** Calls `auth.test` on the Slack API. Returns bot name and workspace or the error.

### Manual Verification Steps

1. Post `/ticket` in `#listing-team-secure`. Confirm the modal opens with all 7 request types.
2. Submit a test ticket. Confirm the channel notification appears with a valid `MVT-XXXXXXXX-XXX` ID.
3. Resolve the test ticket from the admin queue. Confirm the survey DM is sent to the submitter.
4. Submit a survey rating. Confirm the Satisfaction metric updates on the public portal within 2 minutes.
5. Toggle maintenance mode on and off from the admin Settings tab. Confirm the banner appears and disappears on the public portal.

---

## 6. Escalation Contacts

| Role | Name | Contact |
|---|---|---|
| System Owner | Larry Fischer | Slack DM or project management channel |
| Technical Lead | Fair Stack Technologies Dev Team | GitHub Issues on `larryfischer1-a11y/MVT-Slack` |
| Slack Workspace Admin | MVT Admin | `#listing-team-secure` channel admin |

---

## 7. Recovery Checklist

### Slack Bot Failure

1. Navigate to the Slack App settings at api.slack.com/apps.
2. Verify the bot token under "OAuth and Permissions" is active and has `chat:write`, `commands`, and `users:read` scopes.
3. Update `SLACK_BOT_TOKEN` in the project Secrets panel if the token was rotated.
4. Verify `SLACK_SIGNING_SECRET` matches the value in the Slack App "Basic Information" panel.
5. Update `SLACK_CHANNEL_ID` if the channel was archived or recreated.
6. Run the Slack connection test from the Admin Health tab to confirm recovery.

### Database Failure

1. Check the Admin Error Log tab for the specific database error message.
2. Verify `DATABASE_URL` is set correctly in the project Secrets panel.
3. Confirm the database instance is running and accessible.
4. Restart the application server if the connection pool is exhausted.
5. Verify the schema is intact by running a manual count query via the Database panel.

### Maintenance Mode Stuck On

1. Sign in to the Admin Dashboard at `/admin`.
2. Navigate to the Settings tab.
3. Toggle Maintenance Mode off and save.
4. Confirm the public portal no longer shows the maintenance banner.

### Full System Recovery

1. Roll back to the last stable checkpoint using the Version History in the Management UI.
2. Verify all environment secrets are present in the Secrets panel.
3. Run `pnpm test` to confirm all 18 tests pass.
4. Run the Slack connection test from the Admin Health tab.
5. Post a test `/ticket` in `#listing-team-secure` to confirm end-to-end flow.

---

## 8. Ticket ID Format

All tickets use the format `MVT-XXXXXXXX-XXX` where:

- `MVT` is the fixed prefix identifying the Military Veteran Team Listing system.
- `XXXXXXXX` is an 8-character uppercase alphanumeric random segment.
- `XXX` is a zero-padded 3-digit sequential counter per day.

Regex: `^MVT-[A-Z0-9]{8}-\d{3}$`

---

*Military Veteran Team working for you to make the best move!*
