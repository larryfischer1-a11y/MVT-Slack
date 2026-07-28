interface StatusBadgeProps {
  status: string;
}

const config: Record<string, { label: string; className: string }> = {
  pending: { label: "PENDING", className: "bg-yellow-900/40 text-yellow-400 border-yellow-700/50" },
  in_progress: { label: "IN PROGRESS", className: "bg-blue-900/40 text-blue-400 border-blue-700/50" },
  resolved: { label: "RESOLVED", className: "bg-green-900/40 text-green-400 border-green-700/50" },
  closed: { label: "CLOSED", className: "bg-gray-700/40 text-gray-400 border-gray-600/50" },
  cancelled: { label: "CANCELLED", className: "bg-red-900/40 text-red-400 border-red-700/50" },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const cfg = config[status] ?? config.pending;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

