# MVT Listing Ticketing System — TODO

## Database
- [x] Add tickets table to drizzle/schema.ts (MVT-XXXXXXXX-XXX ID format)
- [x] Add surveys table to drizzle/schema.ts
- [x] Add error_logs table to drizzle/schema.ts
- [x] Add system_settings table to drizzle/schema.ts
- [x] Generate migration SQL and apply via webdev_execute_sql

## Backend — tRPC API
- [x] Public: ticket lookup by ID (regex validation)
- [x] Public: live metrics (handled, active, avg turnaround, satisfaction)
- [x] Public: queue by status counts
- [x] Public: queue by priority counts
- [x] Public: active ticket list (sorted by priority)
- [x] Public: resolved ticket list
- [x] Public: maintenance status
- [x] Admin: list tickets with filters
- [x] Admin: update ticket status
- [x] Admin: assign ticket
- [x] Admin: maintenance mode toggle + custom message
- [x] Admin: health check (DB + Slack)
- [x] Admin: test Slack connection
- [x] Admin: get error logs
- [x] Survey: submit rating (1-5) + comment

## Slack Integration
- [x] POST /api/slack/command — channel restriction to #listing-team-secure
- [x] POST /api/slack/command — open modal with 7 request types
- [x] POST /api/slack/interaction — create ticket on modal submit
- [x] POST /api/slack/interaction — post channel notification (ID, type, priority, status, submitter, queue position)
- [x] POST /api/slack/interaction — send survey DM on ticket resolution
- [x] Slack helper utility (postMessage, openModal, sendDM)

## Public Portal
- [x] Ticket status lookup with MVT-XXXXXXXX-XXX regex validation
- [x] Live metrics cards (4 cards, 2-min auto-refresh)
- [x] Queue counts by status and priority
- [x] Active ticket list (priority-sorted cards)
- [x] Resolved ticket list
- [x] Maintenance mode banner (disables lookup when active)
- [x] MVT eagle branding + gold/dark theme

## Admin Dashboard
- [x] Protected route (Manus OAuth + admin role)
- [x] Queue tab: full ticket table with status filter, assign, change status, close
- [x] Health tab: DB check, Slack bot check, Test Connection button
- [x] Settings tab: maintenance mode toggle + custom message
- [x] Errors tab: error log table with timestamp, source, message

## Survey Page
- [x] /survey/:ticketId route
- [x] 1-5 star rating UI
- [x] Optional comment field
- [x] Submit feeds satisfaction metric
- [x] Survey results visible to admin only

## Styling
- [x] Dark military theme (#0a0f1a background)
- [x] Gold accent (#d4a017) throughout
- [x] Uppercase tracking-widest labels
- [x] Monospace ticket IDs
- [x] Card-based glass-morphism layout
- [x] MVT eagle branding in header
- [x] Google Fonts (military-style typography)

## Documentation
- [x] MONITORING_PLAN.md at project root

## Testing
- [x] Ticket lookup: reject invalid format
- [x] Ticket lookup: return not found for valid but missing ID
- [x] Metrics endpoint returns expected shape
- [x] Queue endpoints return expected shape
- [x] Admin procedures reject non-admin users
- [x] Admin procedures reject unauthenticated users
- [x] Survey rating range validation (1-5)
- [x] Maintenance status works without auth
- [x] All 18 tests passing

## GitHub
- [x] Push all code to larryfischer1-a11y/MVT-Slack

## New Features (Round 2)
- [x] Ticket detail page: /ticket/:ticketId route on public portal
- [x] Ticket detail: status timeline with timestamps
- [x] Ticket detail: property address, description, submitter, assigned to
- [x] Ticket detail: survey result if submitted
- [x] Ticket detail: link from active/resolved ticket cards on Home page
- [x] tRPC: lookup procedure returns full detail (reused existing)
- [x] Slack DM on status change: notify submitter when admin updates status
- [x] Slack DM: include ticket ID, new status, and portal link
- [x] Weekly digest: POST /api/scheduled/weekly-digest handler
- [x] Weekly digest: post to #listing-team-secure with tickets opened, resolved, avg satisfaction
- [x] Weekly digest: mounted in server/_core/index.ts before tRPC
- [x] Tests: ticket detail lookup (NOT_FOUND, BAD_REQUEST cases)
- [x] Tests: weekly digest stats shape
- [x] Tests: survey.adminList auth enforcement
- [x] All 25 tests passing
- [ ] Weekly digest: Heartbeat cron registered (requires deployed site)
- [ ] GitHub: push all round 2 changes
