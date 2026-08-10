import { useParams, Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { MVTHeader } from "@/components/MVTHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import {
  ArrowLeft,
  MapPin,
  User,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Star,
  RefreshCw,
  FileText,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const STATUS_ORDER = ["pending", "in_progress", "resolved", "closed", "cancelled"] as const;
type TicketStatus = (typeof STATUS_ORDER)[number];

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
  cancelled: "Cancelled",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock className="h-4 w-4" />,
  in_progress: <RefreshCw className="h-4 w-4" />,
  resolved: <CheckCircle2 className="h-4 w-4" />,
  closed: <CheckCircle2 className="h-4 w-4" />,
  cancelled: <XCircle className="h-4 w-4" />,
};

function StatusTimeline({
  currentStatus,
  createdAt,
  resolvedAt,
}: {
  currentStatus: string;
  createdAt: Date | string;
  resolvedAt?: Date | string | null;
}) {
  const stepTimestamps: Record<string, string | null> = {
    pending: new Date(createdAt).toLocaleString(),
    in_progress: null,
    resolved: resolvedAt ? new Date(resolvedAt).toLocaleString() : null,
    closed: resolvedAt ? new Date(resolvedAt).toLocaleString() : null,
    cancelled: resolvedAt ? new Date(resolvedAt).toLocaleString() : null,
  };

  const isCancelled = currentStatus === "cancelled";
  const flow = isCancelled
    ? (["pending", "in_progress", "cancelled"] as TicketStatus[])
    : (["pending", "in_progress", "resolved", "closed"] as TicketStatus[]);

  const currentIdx = flow.indexOf(currentStatus as TicketStatus);

  return (
    <div className="glass-card rounded-xl p-6">
      <h2 className="label-military text-foreground mb-5 flex items-center gap-2">
        <Clock className="h-4 w-4 text-primary" />
        Status Timeline
      </h2>
      <div className="relative">
        {/* Connector line */}
        <div className="absolute left-4 top-4 bottom-4 w-px bg-border/40" />
        <div className="space-y-4">
          {flow.map((step, idx) => {
            const isCompleted = idx < currentIdx;
            const isCurrent = idx === currentIdx;
            const isPending = idx > currentIdx;
            return (
              <div key={step} className="flex items-center gap-4 relative">
                <div
                  className={`relative z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 transition-all ${
                    isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : isCompleted
                      ? "border-green-500 bg-green-500/20 text-green-400"
                      : "border-border/50 bg-background text-muted-foreground/40"
                  }`}
                >
                  {STATUS_ICONS[step]}
                </div>
                <div className="flex-1">
                  <div
                    className={`label-military text-sm ${
                      isCurrent
                        ? "text-primary"
                        : isCompleted
                        ? "text-green-400"
                        : "text-muted-foreground/40"
                    }`}
                  >
                    {STATUS_LABELS[step]}
                  </div>
                  {isCurrent && (
                    <div className="text-xs text-muted-foreground mt-0.5">
                      Current status
                      {stepTimestamps[step] && (
                        <span className="ml-1 text-primary/70">· {stepTimestamps[step]}</span>
                      )}
                    </div>
                  )}
                  {isCompleted && (
                    <div className="text-xs text-green-500/70 mt-0.5">
                      Completed
                      {stepTimestamps[step] && (
                        <span className="ml-1">· {stepTimestamps[step]}</span>
                      )}
                    </div>
                  )}
                  {isPending && (
                    <div className="text-xs text-muted-foreground/30 mt-0.5">Upcoming</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function TicketDetail() {
  const { ticketId } = useParams<{ ticketId: string }>();

  const { data: ticket, isLoading, error } = trpc.tickets.lookup.useQuery(
    { ticketId: ticketId ?? "" },
    { enabled: !!ticketId, retry: false }
  );

  const { data: survey } = trpc.survey.getByTicketId.useQuery(
    { ticketId: ticketId ?? "" },
    { enabled: !!ticket }
  );

  return (
    <div className="min-h-screen bg-background">
      <MVTHeader />
      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Back link */}
        <Link href="/">
          <a className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors mb-6 label-military text-xs">
            <ArrowLeft className="h-4 w-4" />
            Back to Portal
          </a>
        </Link>

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <RefreshCw className="h-10 w-10 text-primary animate-spin" />
            <p className="label-military text-muted-foreground">Loading ticket...</p>
          </div>
        )}

        {error && (
          <div className="glass-card rounded-xl p-10 text-center">
            <AlertTriangle className="h-12 w-12 text-destructive/50 mx-auto mb-4" />
            <h2 className="font-display text-xl text-foreground mb-2">Ticket Not Found</h2>
            <p className="text-muted-foreground mb-6">
              No ticket matching <span className="ticket-id">{ticketId}</span> was found.
            </p>
            <Link href="/">
              <Button className="bg-primary text-primary-foreground label-military">
                Return to Portal
              </Button>
            </Link>
          </div>
        )}

        {ticket && (
          <div className="space-y-6">
            {/* Header card */}
            <div className="glass-card rounded-xl p-6">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <FileText className="h-5 w-5 text-primary" />
                    <h1 className="font-display text-xl text-foreground">Ticket Detail</h1>
                  </div>
                  <div className="ticket-id text-lg text-primary mb-3">{ticket.ticketId}</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusBadge status={ticket.status} />
                    <PriorityBadge priority={ticket.priority} />
                  </div>
                </div>
                <div className="text-right">
                  <div className="label-military text-muted-foreground text-xs mb-1">Submitted</div>
                  <div className="text-foreground/80 text-sm">
                    {new Date(ticket.createdAt).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </div>
                  <div className="text-muted-foreground text-xs mt-0.5">
                    {new Date(ticket.createdAt).toLocaleTimeString("en-US", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Details card */}
              <div className="glass-card rounded-xl p-6 space-y-5">
                <h2 className="label-military text-foreground flex items-center gap-2">
                  <FileText className="h-4 w-4 text-primary" />
                  Request Details
                </h2>

                <div>
                  <div className="label-military text-muted-foreground text-xs mb-1">Request Type</div>
                  <div className="text-foreground">{ticket.requestType}</div>
                </div>

                {ticket.propertyAddress && (
                  <div>
                    <div className="label-military text-muted-foreground text-xs mb-1 flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> Property Address
                    </div>
                    <div className="text-foreground">{ticket.propertyAddress}</div>
                  </div>
                )}

                {ticket.description && (
                  <div>
                    <div className="label-military text-muted-foreground text-xs mb-1">Description</div>
                    <div className="text-foreground/80 text-sm leading-relaxed whitespace-pre-wrap">
                      {ticket.description}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/30">
                  <div>
                    <div className="label-military text-muted-foreground text-xs mb-1 flex items-center gap-1">
                      <User className="h-3 w-3" /> Submitted By
                    </div>
                    <div className="text-foreground/80 text-sm">{ticket.submitterName ?? "—"}</div>
                  </div>
                  <div>
                    <div className="label-military text-muted-foreground text-xs mb-1 flex items-center gap-1">
                      <UserCheck className="h-3 w-3" /> Assigned To
                    </div>
                    <div className="text-foreground/80 text-sm">{ticket.assignedTo ?? "Unassigned"}</div>
                  </div>
                </div>

                {ticket.resolvedAt && (
                  <div className="pt-2 border-t border-border/30">
                    <div className="label-military text-muted-foreground text-xs mb-1">Resolved At</div>
                    <div className="text-green-400 text-sm">
                      {new Date(ticket.resolvedAt).toLocaleString()}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border/30">
                  <div className="label-military text-muted-foreground text-xs mb-1">Queue Position</div>
                  <div className="text-foreground/80 text-sm">#{ticket.queuePosition ?? 1}</div>
                </div>
              </div>

              {/* Timeline */}
              <StatusTimeline
                currentStatus={ticket.status}
                createdAt={ticket.createdAt}
                resolvedAt={ticket.resolvedAt}
              />
            </div>

            {/* Survey result */}
            {survey ? (
              <div className="glass-card rounded-xl p-6">
                <h2 className="label-military text-foreground mb-4 flex items-center gap-2">
                  <Star className="h-4 w-4 text-primary" />
                  Satisfaction Survey
                </h2>
                <div className="flex items-center gap-3 mb-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`h-6 w-6 ${
                        i < survey.rating ? "text-primary fill-primary" : "text-muted-foreground/20"
                      }`}
                    />
                  ))}
                  <span className="text-foreground font-display text-lg">{survey.rating}/5</span>
                </div>
                {survey.comment && (
                  <p className="text-foreground/70 text-sm italic">"{survey.comment}"</p>
                )}
                <div className="text-muted-foreground text-xs mt-2">
                  Submitted {new Date(survey.submittedAt).toLocaleString()}
                </div>
              </div>
            ) : ticket.status === "resolved" ? (
              <div className="glass-card rounded-xl p-6 text-center">
                <Star className="h-8 w-8 text-primary/30 mx-auto mb-2" />
                <p className="label-military text-muted-foreground text-sm">Survey not yet submitted</p>
                <Link href={`/survey/${ticket.ticketId}`}>
                  <Button variant="outline" className="mt-3 border-primary/50 text-primary hover:bg-primary/10 label-military text-xs">
                    Rate Your Experience
                  </Button>
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
