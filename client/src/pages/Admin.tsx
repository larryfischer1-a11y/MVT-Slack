import { useState, useRef, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { MVTHeader } from "@/components/MVTHeader";
import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  Shield,
  Activity,
  Settings,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Database,
  Slack,
  Lock,
  Star,
  MessageSquare,
  Send,
  ChevronDown,
  ChevronUp,
  User,
  Users,
  EyeOff,
} from "lucide-react";

const TABS = ["queue", "health", "settings", "errors"] as const;
type Tab = "queue" | "health" | "surveys" | "settings" | "errors";
const ALL_TABS: Tab[] = ["queue", "health", "surveys", "settings", "errors"];

export default function Admin() {
  const { user, loading, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("queue");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <RefreshCw className="h-8 w-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-6">
        <Lock className="h-16 w-16 text-primary/50" />
        <h1 className="font-display text-2xl text-foreground">ADMIN ACCESS REQUIRED</h1>
        <p className="text-muted-foreground">Sign in with your MVT admin account to continue.</p>
        <Button onClick={() => startLogin()} className="bg-primary text-primary-foreground label-military">
          SIGN IN
        </Button>
      </div>
    );
  }

  if (user?.role !== "admin") {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <XCircle className="h-16 w-16 text-destructive/50" />
        <h1 className="font-display text-2xl text-foreground">ACCESS DENIED</h1>
        <p className="text-muted-foreground">Your account does not have admin privileges.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <MVTHeader />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Shield className="h-6 w-6 text-primary" />
          <h1 className="font-display text-2xl text-foreground">ADMIN COMMAND CENTER</h1>
          <span className="label-military text-xs text-muted-foreground ml-auto">
            Signed in as {user.name ?? user.email}
          </span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 mb-6 p-1 bg-secondary/30 rounded-lg w-fit">
          {ALL_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`label-military px-4 py-2 rounded-md text-xs transition-all ${
                activeTab === tab
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "queue" && "Queue"}
              {tab === "health" && "Health"}
              {tab === "surveys" && "Surveys"}
              {tab === "settings" && "Settings"}
              {tab === "errors" && "Error Log"}
            </button>
          ))}
        </div>

        {activeTab === "queue" && <QueueTab statusFilter={statusFilter} setStatusFilter={setStatusFilter} />}
        {activeTab === "health" && <HealthTab />}
        {activeTab === "surveys" && <SurveysTab />}
        {activeTab === "settings" && <SettingsTab />}
        {activeTab === "errors" && <ErrorsTab />}
      </main>
    </div>
  );
}

// ── Admin Comment Feed ────────────────────────────────────────────────────────

function AdminCommentFeed({ ticketId, ticketStatus }: { ticketId: string; ticketStatus: string }) {
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const utils = trpc.useUtils();

  const { data: messages, isLoading } = trpc.tickets.adminGetMessages.useQuery(
    { ticketId },
    { refetchInterval: 15_000 }
  );

  const addMessage = trpc.tickets.adminAddMessage.useMutation({
    onSuccess: () => {
      setBody("");
      utils.tickets.adminGetMessages.invalidate({ ticketId });
      toast.success(isInternal ? "Internal note saved." : "Reply sent to agent and posted in Slack.");
    },
    onError: (err) => toast.error(err.message ?? "Failed to send message."),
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
    addMessage.mutate({ ticketId, body: trimmed, isInternal });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="mt-4 pt-4 border-t border-border/40 space-y-3">
      <div className="flex items-center gap-2 label-military text-primary text-xs">
        <MessageSquare className="h-3.5 w-3.5" />
        Ticket Discussion
        <span className="text-muted-foreground ml-auto text-[10px]">Auto-refresh: 15s</span>
      </div>

      {/* Message thread */}
      <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
        {isLoading && (
          <p className="text-xs text-muted-foreground text-center py-3">Loading messages...</p>
        )}
        {!isLoading && (!messages || messages.length === 0) && (
          <div className="text-center py-4 text-muted-foreground">
            <MessageSquare className="h-5 w-5 mx-auto mb-1.5 opacity-30" />
            <p className="text-xs label-military">No messages yet.</p>
          </div>
        )}
        {messages?.map((msg) => {
          const isAdmin = msg.authorRole === "admin";
          const isInternalNote = Boolean(msg.isInternal);
          return (
            <div
              key={msg.id}
              className={`flex gap-2 ${isAdmin ? "flex-row-reverse" : "flex-row"}`}
            >
              <div
                className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center ${
                  isAdmin
                    ? isInternalNote
                      ? "bg-yellow-500/20 text-yellow-400"
                      : "bg-primary/20 text-primary"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {isAdmin ? (
                  isInternalNote ? <EyeOff className="h-3 w-3" /> : <Users className="h-3 w-3" />
                ) : (
                  <User className="h-3 w-3" />
                )}
              </div>
              <div
                className={`max-w-[80%] rounded-lg px-3 py-2 text-xs ${
                  isAdmin
                    ? isInternalNote
                      ? "bg-yellow-900/20 border border-yellow-700/40 text-yellow-100/80"
                      : "bg-primary/15 border border-primary/30 text-foreground"
                    : "bg-secondary/60 border border-border text-foreground"
                }`}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="label-military text-[9px] text-muted-foreground">
                    {msg.authorName ?? (isAdmin ? "MVT Team" : "Agent")}
                    {isInternalNote && (
                      <span className="ml-1 text-yellow-500/70">(internal)</span>
                    )}
                  </span>
                  <span className="text-[9px] text-muted-foreground/50 ml-auto">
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
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch
                checked={isInternal}
                onCheckedChange={setIsInternal}
                className="scale-75"
              />
              <span className="text-xs label-military text-muted-foreground flex items-center gap-1">
                <EyeOff className="h-3 w-3" />
                Internal Note
              </span>
            </div>
            {!isInternal && (
              <span className="text-[10px] text-muted-foreground">
                Reply will be visible to agent and posted in Slack
              </span>
            )}
            {isInternal && (
              <span className="text-[10px] text-yellow-500/70">
                Internal note — only visible to admins, not posted to Slack
              </span>
            )}
          </div>
          <div className="flex gap-2 items-end">
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                isInternal
                  ? "Write an internal note (not visible to agent)..."
                  : "Reply to agent... (Ctrl+Enter to send)"
              }
              className={`bg-input border-border text-foreground text-xs resize-none min-h-[60px] ${
                isInternal ? "border-yellow-700/50" : ""
              }`}
              disabled={addMessage.isPending}
            />
            <Button
              onClick={handleSend}
              disabled={!body.trim() || addMessage.isPending}
              size="sm"
              className={`h-10 px-3 label-military ${
                isInternal
                  ? "bg-yellow-700/80 text-yellow-100 hover:bg-yellow-700"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {addMessage.isPending ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </div>
      )}
      {isClosed && (
        <p className="text-xs text-muted-foreground text-center label-military">
          Ticket is {ticketStatus}. No new messages.
        </p>
      )}
    </div>
  );
}

// ── Queue Tab ────────────────────────────────────────────────────────────────

function QueueTab({ statusFilter, setStatusFilter }: { statusFilter: string; setStatusFilter: (v: string) => void }) {
  const [assignInputs, setAssignInputs] = useState<Record<number, string>>({});
  const [expandedTicketId, setExpandedTicketId] = useState<string | null>(null);

  const utils = trpc.useUtils();
  const { data: tickets, isLoading, refetch } = trpc.tickets.adminList.useQuery(
    statusFilter !== "all" ? { status: statusFilter } : undefined
  );

  const updateStatus = trpc.tickets.adminUpdateStatus.useMutation({
    onSuccess: () => {
      toast.success("Ticket updated");
      utils.tickets.adminList.invalidate();
      utils.tickets.activeList.invalidate();
      utils.tickets.resolvedList.invalidate();
      utils.tickets.metrics.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const assign = trpc.tickets.adminAssign.useMutation({
    onSuccess: () => {
      toast.success("Ticket assigned");
      utils.tickets.adminList.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  // Sort resolved tickets most recent first within the returned list
  const sortedTickets = tickets
    ? [...tickets].sort((a, b) => {
        if (a.status === "resolved" && b.status !== "resolved") return 1;
        if (b.status === "resolved" && a.status !== "resolved") return -1;
        if (a.status === "resolved" && b.status === "resolved") {
          return new Date(b.resolvedAt ?? b.createdAt).getTime() - new Date(a.resolvedAt ?? a.createdAt).getTime();
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
    : tickets;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-48 bg-input border-border text-foreground">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent className="bg-card border-border">
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="resolved">Resolved</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-border text-muted-foreground hover:text-foreground">
          <RefreshCw className="h-4 w-4 mr-1" /> Refresh
        </Button>
        <span className="label-military text-muted-foreground text-xs ml-auto">
          {tickets?.length ?? 0} tickets
        </span>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><RefreshCw className="h-8 w-8 text-primary animate-spin" /></div>
      ) : sortedTickets?.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">
          <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-500/50" />
          <p className="label-military">No tickets found</p>
        </div>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-secondary/30">
                  {["", "Ticket ID", "Type", "Priority", "Status", "Submitter", "Assigned To", "Created", "Actions"].map((h) => (
                    <th key={h} className="label-military text-muted-foreground text-left px-4 py-3 text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedTickets?.map((t) => {
                  const isExpanded = expandedTicketId === t.ticketId;
                  return (
                    <>
                      <tr
                        key={t.id}
                        className={`border-b border-border/30 hover:bg-secondary/20 transition-colors ${isExpanded ? "bg-secondary/30" : ""}`}
                      >
                        {/* Expand toggle */}
                        <td className="px-2 py-3">
                          <button
                            onClick={() => setExpandedTicketId(isExpanded ? null : t.ticketId)}
                            className="text-muted-foreground hover:text-primary transition-colors"
                            title={isExpanded ? "Collapse discussion" : "Open discussion"}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                        <td className="px-4 py-3 ticket-id text-xs">{t.ticketId}</td>
                        <td className="px-4 py-3 text-foreground/80 text-xs max-w-[160px] truncate">{t.requestType}</td>
                        <td className="px-4 py-3"><PriorityBadge priority={t.priority} /></td>
                        <td className="px-4 py-3"><StatusBadge status={t.status} /></td>
                        <td className="px-4 py-3 text-foreground/70 text-xs">{t.submitterName ?? "—"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={assignInputs[t.id] !== undefined ? assignInputs[t.id] : (t.assignedTo ?? "")}
                              onChange={(e) => setAssignInputs((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              placeholder="Assign..."
                              className="text-xs bg-input border border-border rounded px-2 py-0.5 text-foreground w-20 focus:outline-none focus:border-primary"
                            />
                            {assignInputs[t.id] !== undefined && assignInputs[t.id] !== (t.assignedTo ?? "") && (
                              <button
                                onClick={() => {
                                  assign.mutate({ ticketId: t.ticketId, assignedTo: assignInputs[t.id]! });
                                  setAssignInputs((prev) => { const n = { ...prev }; delete n[t.id]; return n; });
                                }}
                                className="text-[10px] label-military text-primary hover:text-primary/80 whitespace-nowrap"
                              >
                                SAVE
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground text-xs">
                          {new Date(t.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-1">
                            {t.status === "pending" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs h-6 px-2 border-blue-700/50 text-blue-400 hover:bg-blue-900/30"
                                onClick={() => updateStatus.mutate({ ticketId: t.ticketId, status: "in_progress" })}
                              >
                                Start
                              </Button>
                            )}
                            {(t.status === "pending" || t.status === "in_progress") && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs h-6 px-2 border-green-700/50 text-green-400 hover:bg-green-900/30"
                                onClick={() => updateStatus.mutate({ ticketId: t.ticketId, status: "resolved" })}
                              >
                                Resolve
                              </Button>
                            )}
                            {t.status !== "closed" && t.status !== "cancelled" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-xs h-6 px-2 border-gray-600/50 text-gray-400 hover:bg-gray-800/30"
                                onClick={() => updateStatus.mutate({ ticketId: t.ticketId, status: "closed" })}
                              >
                                Close
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr key={`${t.id}-discussion`} className="bg-secondary/10 border-b border-border/30">
                          <td colSpan={9} className="px-6 py-4">
                            <AdminCommentFeed ticketId={t.ticketId} ticketStatus={t.status} />
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Health Tab ───────────────────────────────────────────────────────────────

function HealthTab() {
  const { data: health, isLoading, refetch } = trpc.tickets.adminHealthCheck.useQuery();
  const testSlack = trpc.tickets.adminTestSlack.useMutation({
    onSuccess: (data) => {
      if (data.ok) toast.success(`Slack test message sent. Bot: ${data.botName}`);
      else toast.error(`Slack test failed: ${data.error}`);
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-lg text-foreground">Connection Health</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-border text-muted-foreground ml-auto">
          <RefreshCw className="h-4 w-4 mr-1" /> Refresh
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><RefreshCw className="h-8 w-8 text-primary animate-spin" /></div>
      ) : (
        <>
          <div className="glass-card rounded-xl p-5 flex items-center gap-4">
            <Database className="h-8 w-8 text-primary" />
            <div className="flex-1">
              <div className="label-military text-foreground">Database</div>
              <div className="text-sm text-muted-foreground mt-1">
                {health?.db.ok ? "Connected — query test passed" : `Error: ${health?.db.error}`}
              </div>
            </div>
            {health?.db.ok ? (
              <CheckCircle2 className="h-6 w-6 text-green-400" />
            ) : (
              <XCircle className="h-6 w-6 text-destructive" />
            )}
          </div>

          <div className="glass-card rounded-xl p-5 flex items-center gap-4">
            <Slack className="h-8 w-8 text-primary" />
            <div className="flex-1">
              <div className="label-military text-foreground">Slack Bot</div>
              <div className="text-sm text-muted-foreground mt-1">
                {health?.slack.ok
                  ? `Connected — Bot: ${health.slack.botName}`
                  : `Error: ${health?.slack.error ?? "Not configured"}`}
              </div>
            </div>
            {health?.slack.ok ? (
              <CheckCircle2 className="h-6 w-6 text-green-400" />
            ) : (
              <XCircle className="h-6 w-6 text-destructive" />
            )}
          </div>

          <Button
            onClick={() => testSlack.mutate()}
            disabled={testSlack.isPending}
            className="bg-primary text-primary-foreground label-military w-full"
          >
            {testSlack.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Activity className="h-4 w-4 mr-2" />
            )}
            TEST SLACK CONNECTION
          </Button>
        </>
      )}
    </div>
  );
}

// ── Settings Tab ─────────────────────────────────────────────────────────────

function SettingsTab() {
  const utils = trpc.useUtils();
  const { data: maintenance, isLoading } = trpc.tickets.adminGetMaintenanceMode.useQuery();
  const [message, setMessage] = useState("");

  const setMaintenance = trpc.tickets.adminSetMaintenanceMode.useMutation({
    onSuccess: () => {
      toast.success("Maintenance mode updated");
      utils.tickets.adminGetMaintenanceMode.invalidate();
      utils.tickets.maintenanceStatus.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const handleToggle = (enabled: boolean) => {
    setMaintenance.mutate({
      enabled,
      message: message || maintenance?.message,
    });
  };

  return (
    <div className="space-y-6 max-w-xl">
      <h2 className="font-display text-lg text-foreground">System Settings</h2>
      {isLoading ? (
        <div className="flex justify-center py-12"><RefreshCw className="h-8 w-8 text-primary animate-spin" /></div>
      ) : (
        <div className="glass-card rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="label-military text-foreground">Maintenance Mode</div>
              <div className="text-sm text-muted-foreground mt-1">
                Disables ticket lookup and shows a banner on the public portal.
              </div>
            </div>
            <Switch
              checked={maintenance?.enabled ?? false}
              onCheckedChange={handleToggle}
              disabled={setMaintenance.isPending}
            />
          </div>
          <div>
            <div className="label-military text-muted-foreground mb-2">Maintenance Message</div>
            <Textarea
              value={message || maintenance?.message || ""}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Enter maintenance message..."
              className="bg-input border-border text-foreground resize-none"
              rows={3}
            />
          </div>
          <Button
            onClick={() => setMaintenance.mutate({ enabled: maintenance?.enabled ?? false, message })}
            disabled={setMaintenance.isPending || !message}
            className="bg-primary text-primary-foreground label-military"
          >
            {setMaintenance.isPending ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Settings className="h-4 w-4 mr-2" />}
            SAVE MESSAGE
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Surveys Tab ──────────────────────────────────────────────────────────────

function SurveysTab() {
  const { data: surveys, isLoading, refetch } = trpc.survey.adminList.useQuery();

  const avg =
    surveys && surveys.length > 0
      ? (surveys.reduce((sum, s) => sum + s.rating, 0) / surveys.length).toFixed(2)
      : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-lg text-foreground">Survey Results</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-border text-muted-foreground ml-auto">
          <RefreshCw className="h-4 w-4 mr-1" /> Refresh
        </Button>
        <span className="label-military text-muted-foreground text-xs">
          {surveys?.length ?? 0} responses {avg ? `| Avg: ${avg}/5` : ""}
        </span>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-12"><RefreshCw className="h-8 w-8 text-primary animate-spin" /></div>
      ) : surveys?.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">
          <Star className="h-10 w-10 mx-auto mb-3 text-primary/30" />
          <p className="label-military">No surveys submitted yet</p>
        </div>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-secondary/30">
                  {["Ticket ID", "Rating", "Comment", "Submitted"].map((h) => (
                    <th key={h} className="label-military text-muted-foreground text-left px-4 py-3 text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {surveys?.map((s) => (
                  <tr key={s.id} className="border-b border-border/30 hover:bg-secondary/20">
                    <td className="px-4 py-2 ticket-id text-xs">{s.ticketId}</td>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className={`h-3 w-3 ${i < s.rating ? "text-primary fill-primary" : "text-muted-foreground/20"}`} />
                        ))}
                        <span className="text-xs text-foreground/70 ml-1">{s.rating}/5</span>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-foreground/70 text-xs max-w-xs truncate">{s.comment ?? "—"}</td>
                    <td className="px-4 py-2 text-muted-foreground text-xs whitespace-nowrap">
                      {new Date(s.submittedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Errors Tab ───────────────────────────────────────────────────────────────

function ErrorsTab() {
  const { data: logs, isLoading, refetch } = trpc.tickets.adminGetErrorLogs.useQuery({ limit: 100 });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="font-display text-lg text-foreground">Error Log</h2>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="border-border text-muted-foreground ml-auto">
          <RefreshCw className="h-4 w-4 mr-1" /> Refresh
        </Button>
        <span className="label-military text-muted-foreground text-xs">{logs?.length ?? 0} entries</span>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-12"><RefreshCw className="h-8 w-8 text-primary animate-spin" /></div>
      ) : logs?.length === 0 ? (
        <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">
          <CheckCircle2 className="h-10 w-10 mx-auto mb-3 text-green-500/50" />
          <p className="label-military">No errors logged</p>
        </div>
      ) : (
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50 bg-secondary/30">
                  {["Timestamp", "Source", "Message"].map((h) => (
                    <th key={h} className="label-military text-muted-foreground text-left px-4 py-3 text-[10px]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs?.map((log) => (
                  <tr key={log.id} className="border-b border-border/30 hover:bg-secondary/20">
                    <td className="px-4 py-2 text-muted-foreground text-xs whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2">
                      <span className="label-military text-primary text-[10px]">{log.source}</span>
                    </td>
                    <td className="px-4 py-2 text-foreground/80 text-xs max-w-lg truncate">{log.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
