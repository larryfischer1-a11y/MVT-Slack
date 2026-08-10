import { useState, useCallback, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Link } from "wouter";
import { MVTHeader } from "@/components/MVTHeader";
import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Search,
  Activity,
  CheckCircle2,
  Clock,
  Star,
  Shield,
  AlertTriangle,
  RefreshCw,
  Home as HomeIcon,
  Camera,
  TrendingUp,
  TrendingDown,
  Settings,
  XCircle,
  CheckSquare,
  MessageSquare,
  Send,
  User,
  Users,
} from "lucide-react";

const TICKET_ID_REGEX = /^MVT-[A-Z0-9]{8}-\d{3}$/;

const REQUEST_TYPE_ICONS: Record<string, React.ReactNode> = {
  "Create a Listing": <HomeIcon className="h-4 w-4" />,
  "Listing Photo Shoot Request": <Camera className="h-4 w-4" />,
  "Listing Post Up": <TrendingUp className="h-4 w-4" />,
  "Listing Post Down": <TrendingDown className="h-4 w-4" />,
  "Listing Management": <Settings className="h-4 w-4" />,
  "Closed Listing": <CheckSquare className="h-4 w-4" />,
  "Cancelled Listing": <XCircle className="h-4 w-4" />,
};

// ─── Comment Feed Component ───────────────────────────────────────────────────

function CommentFeed({ ticketId, ticketStatus }: { ticketId: string; ticketStatus: string }) {
  const [body, setBody] = useState("");
  const [authorName, setAuthorName] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();

  const { data: messages, isLoading } = trpc.tickets.getMessages.useQuery(
    { ticketId },
    { refetchInterval: 15_000 }
  );

  const addMessage = trpc.tickets.addAgentMessage.useMutation({
    onSuccess: () => {
      setBody("");
      utils.tickets.getMessages.invalidate({ ticketId });
      toast.success("Message sent to the team.");
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to send message.");
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const isClosed =
    ticketStatus === "resolved" ||
    ticketStatus === "closed" ||
    ticketStatus === "cancelled";

  const handleSend = () => {
    const trimmed = body.trim();
    if (!trimmed) return;
    addMessage.mutate({ ticketId, body: trimmed, authorName: authorName.trim() || undefined });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="mt-5 pt-4 border-t border-border/50 space-y-4">
      <div className="flex items-center gap-2 label-military text-primary text-xs">
        <MessageSquare className="h-3.5 w-3.5" />
        Ticket Discussion
        <span className="text-muted-foreground ml-auto text-[10px]">Auto-refresh: 15s</span>
      </div>

      {/* Message thread */}
      <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
        {isLoading && (
          <p className="text-xs text-muted-foreground text-center py-4">Loading messages...</p>
        )}
        {!isLoading && (!messages || messages.length === 0) && (
          <div className="text-center py-6 text-muted-foreground">
            <MessageSquare className="h-6 w-6 mx-auto mb-2 opacity-30" />
            <p className="text-xs label-military">No messages yet. Ask the team a question below.</p>
          </div>
        )}
        {messages?.map((msg) => {
          const isAdmin = msg.authorRole === "admin";
          return (
            <div
              key={msg.id}
              className={`flex gap-2.5 ${isAdmin ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                  isAdmin ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
                }`}
              >
                {isAdmin ? <Users className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
              </div>
              <div
                className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-sm ${
                  isAdmin
                    ? "bg-primary/15 border border-primary/30 text-foreground"
                    : "bg-secondary/60 border border-border text-foreground"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="label-military text-[10px] text-muted-foreground">
                    {msg.authorName ?? (isAdmin ? "MVT Team" : "Agent")}
                  </span>
                  <span className="text-[9px] text-muted-foreground/60 ml-auto">
                    {new Date(msg.createdAt).toLocaleString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      {!isClosed && (
        <div className="space-y-2">
          <Input
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            placeholder="Your name (optional)"
            className="bg-input border-border text-foreground text-sm h-8"
          />
          <div className="flex gap-2 items-end">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask the team a clarifying question... (Ctrl+Enter to send)"
              className="bg-input border-border text-foreground text-sm resize-none min-h-[72px]"
              disabled={addMessage.isPending}
            />
            <Button
              onClick={handleSend}
              disabled={!body.trim() || addMessage.isPending}
              size="sm"
              className="bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-3"
            >
              {addMessage.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Your message will be sent to the MVT team and also posted in Slack.
          </p>
        </div>
      )}
      {isClosed && (
        <p className="text-xs text-muted-foreground text-center label-military">
          This ticket is {ticketStatus}. No new messages can be added.
        </p>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function Home() {
  const [lookupInput, setLookupInput] = useState("");
  const [lookupId, setLookupId] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const { data: maintenance } = trpc.tickets.maintenanceStatus.useQuery(undefined, {
    refetchInterval: 30_000,
  });

  const { data: metrics, isLoading: metricsLoading } = trpc.tickets.metrics.useQuery(undefined, {
    refetchInterval: 120_000,
  });

  const { data: queueByStatus } = trpc.tickets.queueByStatus.useQuery(undefined, {
    refetchInterval: 120_000,
  });

  const { data: queueByPriority } = trpc.tickets.queueByPriority.useQuery(undefined, {
    refetchInterval: 120_000,
  });

  const { data: activeTickets } = trpc.tickets.activeList.useQuery(undefined, {
    refetchInterval: 120_000,
  });

  const { data: resolvedTickets } = trpc.tickets.resolvedList.useQuery(undefined, {
    refetchInterval: 120_000,
  });

  const { data: lookedUpTicket, isLoading: lookupLoading, error: lookupQueryError } =
    trpc.tickets.lookup.useQuery(
      { ticketId: lookupId! },
      { enabled: !!lookupId, retry: false }
    );

  const handleLookup = useCallback(() => {
    const val = lookupInput.trim().toUpperCase();
    setLookupError(null);
    if (!TICKET_ID_REGEX.test(val)) {
      setLookupError("Invalid format. Use MVT-XXXXXXXX-XXX (e.g. MVT-AB12CD34-001)");
      return;
    }
    setLookupId(val);
  }, [lookupInput]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleLookup();
  };

  return (
    <div className="min-h-screen bg-background">
      <MVTHeader />

      <main className="max-w-7xl mx-auto px-4 py-8 space-y-10">
        {/* Hero */}
        <section className="text-center space-y-3 pt-4">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/40 flex items-center justify-center gold-glow">
              <Shield className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-bold text-foreground">
            MVT <span className="text-primary">LISTING</span> TICKETING
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Military Veteran Team — Listing Operations Command Center.
            Submit requests via <span className="ticket-id text-sm">/ticket</span> in{" "}
            <span className="text-primary font-semibold">#listing-team-secure</span>.
          </p>
        </section>

        {/* Status Lookup */}
        <section className="glass-card rounded-xl p-6 max-w-2xl mx-auto">
          <div className="label-military text-primary mb-3 flex items-center gap-2">
            <Search className="h-4 w-4" />
            Ticket Status Lookup
          </div>
          <div className="flex gap-3">
            <Input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
              onKeyDown={handleKeyDown}
              placeholder="MVT-XXXXXXXX-XXX"
              className="font-mono bg-input border-border text-foreground placeholder:text-muted-foreground/50 flex-1"
              disabled={maintenance?.enabled}
            />
            <Button
              onClick={handleLookup}
              disabled={maintenance?.enabled || lookupLoading}
              className="bg-primary text-primary-foreground hover:bg-primary/90 label-military"
            >
              {lookupLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : "LOOKUP"}
            </Button>
          </div>
          {maintenance?.enabled && (
            <p className="text-destructive text-sm mt-2 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> Lookup disabled during maintenance.
            </p>
          )}
          {lookupError && (
            <p className="text-destructive text-sm mt-2">{lookupError}</p>
          )}
          {lookupQueryError && (
            <p className="text-destructive text-sm mt-2">
              {lookupQueryError.message === "Ticket not found" ? "No ticket found with that ID." : lookupQueryError.message}
            </p>
          )}
          {lookedUpTicket && (
            <div className="mt-4 p-4 rounded-lg bg-secondary/50 border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="ticket-id text-lg">{lookedUpTicket.ticketId}</span>
                <StatusBadge status={lookedUpTicket.status} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="label-military text-muted-foreground text-[10px]">Request Type</div>
                  <div className="text-foreground">{lookedUpTicket.requestType}</div>
                </div>
                <div>
                  <div className="label-military text-muted-foreground text-[10px]">Priority</div>
                  <PriorityBadge priority={lookedUpTicket.priority} />
                </div>
                <div>
                  <div className="label-military text-muted-foreground text-[10px]">Submitted By</div>
                  <div className="text-foreground">{lookedUpTicket.submitterName ?? "—"}</div>
                </div>
                <div>
                  <div className="label-military text-muted-foreground text-[10px]">Queue Position</div>
                  <div className="text-foreground">#{lookedUpTicket.queuePosition ?? "—"}</div>
                </div>
                {lookedUpTicket.propertyAddress && (
                  <div className="col-span-2">
                    <div className="label-military text-muted-foreground text-[10px]">Property</div>
                    <div className="text-foreground">{lookedUpTicket.propertyAddress}</div>
                  </div>
                )}
              </div>

              {/* Comment Feed */}
              <CommentFeed
                ticketId={lookedUpTicket.ticketId}
                ticketStatus={lookedUpTicket.status}
              />
            </div>
          )}
        </section>

        {/* Live Metrics */}
        <section>
          <div className="label-military text-primary mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Live Operations Metrics
            <span className="text-muted-foreground text-[10px] ml-auto">Auto-refresh: 2 min</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricCard
              icon={<CheckCircle2 className="h-5 w-5" />}
              label="Requests Handled"
              value={metricsLoading ? "—" : String(metrics?.handled ?? 0)}
              color="text-green-400"
            />
            <MetricCard
              icon={<Activity className="h-5 w-5" />}
              label="Active In Queue"
              value={metricsLoading ? "—" : String(metrics?.active ?? 0)}
              color="text-primary"
            />
            <MetricCard
              icon={<Clock className="h-5 w-5" />}
              label="Avg Turnaround"
              value={
                metricsLoading
                  ? "—"
                  : metrics?.avgTurnaround != null
                  ? `${Number(metrics.avgTurnaround).toFixed(1)}h`
                  : "N/A"
              }
              color="text-blue-400"
            />
            <MetricCard
              icon={<Star className="h-5 w-5" />}
              label="Satisfaction"
              value={
                metricsLoading
                  ? "—"
                  : metrics?.satisfaction != null
                  ? `${metrics.satisfaction}/5`
                  : "N/A"
              }
              color="text-primary"
            />
          </div>
        </section>

        {/* Queue Counts */}
        <section className="grid md:grid-cols-2 gap-6">
          <div className="glass-card rounded-xl p-5">
            <div className="label-military text-primary mb-4">Queue by Status</div>
            <div className="space-y-2">
              {[
                { key: "pending", label: "Pending", color: "bg-yellow-500" },
                { key: "in_progress", label: "In Progress", color: "bg-blue-500" },
                { key: "resolved", label: "Resolved", color: "bg-green-500" },
                { key: "closed", label: "Closed", color: "bg-gray-500" },
                { key: "cancelled", label: "Cancelled", color: "bg-red-500" },
              ].map(({ key, label, color }) => (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${color}`} />
                    <span className="label-military text-muted-foreground">{label}</span>
                  </div>
                  <span className="ticket-id text-sm text-foreground">
                    {(queueByStatus as any)?.[key] ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="glass-card rounded-xl p-5">
            <div className="label-military text-primary mb-4">Active Queue by Priority</div>
            <div className="space-y-2">
              {[
                { key: "urgent", label: "Urgent", color: "bg-red-500" },
                { key: "high", label: "High", color: "bg-orange-500" },
                { key: "medium", label: "Medium", color: "bg-yellow-500" },
                { key: "low", label: "Low", color: "bg-green-500" },
              ].map(({ key, label, color }) => (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${color}`} />
                    <span className="label-military text-muted-foreground">{label}</span>
                  </div>
                  <span className="ticket-id text-sm text-foreground">
                    {(queueByPriority as any)?.[key] ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Active Tickets */}
        <section>
          <div className="label-military text-primary mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4" />
            Active Requests ({activeTickets?.length ?? 0})
          </div>
          {activeTickets?.length === 0 ? (
            <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">
              <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-500/50" />
              <p className="label-military">Queue Clear — No Active Requests</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeTickets?.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>
          )}
        </section>

        {/* Resolved Tickets */}
        {(resolvedTickets?.length ?? 0) > 0 && (
          <section>
            <div className="label-military text-muted-foreground mb-4 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Recently Resolved
            </div>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {resolvedTickets?.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} resolved />
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-border/30 mt-16 py-6 text-center">
        <p className="label-military text-muted-foreground text-xs">
          Military Veteran Team — Listing Operations &nbsp;|&nbsp; Military Veteran Team working for you to make the best move!
        </p>
      </footer>
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="glass-card rounded-xl p-5 flex flex-col gap-2">
      <div className={`${color} flex items-center gap-2`}>
        {icon}
        <span className="label-military text-[10px] text-muted-foreground">{label}</span>
      </div>
      <div className={`text-3xl font-display font-bold ${color}`}>{value}</div>
    </div>
  );
}

function TicketCard({
  ticket,
  resolved = false,
}: {
  ticket: any;
  resolved?: boolean;
}) {
  const icon = REQUEST_TYPE_ICONS[ticket.requestType] ?? <HomeIcon className="h-4 w-4" />;
  return (
    <div className={`glass-card rounded-xl p-4 space-y-3 ${resolved ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <span className="ticket-id text-sm">{ticket.ticketId}</span>
        <StatusBadge status={ticket.status} />
      </div>
      <div className="flex items-center gap-2 text-sm text-foreground/80">
        <span className="text-primary">{icon}</span>
        {ticket.requestType}
      </div>
      <div className="flex items-center justify-between">
        <PriorityBadge priority={ticket.priority} />
        {ticket.submitterName && (
          <span className="text-xs text-muted-foreground">{ticket.submitterName}</span>
        )}
      </div>
      {ticket.propertyAddress && (
        <div className="text-xs text-muted-foreground truncate">{ticket.propertyAddress}</div>
      )}
      <div className="pt-1 border-t border-border/20">
        <Link href={`/ticket/${ticket.ticketId}`}>
          <a className="label-military text-[10px] text-primary hover:text-primary/80 transition-colors">
            VIEW DETAILS →
          </a>
        </Link>
      </div>
    </div>
  );
}
