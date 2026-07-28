interface PriorityBadgeProps {
  priority: string;
}

const config: Record<string, { label: string; className: string }> = {
  urgent: { label: "URGENT", className: "bg-red-900/40 text-red-400 border-red-700/50" },
  high: { label: "HIGH", className: "bg-orange-900/40 text-orange-400 border-orange-700/50" },
  medium: { label: "MEDIUM", className: "bg-yellow-900/40 text-yellow-400 border-yellow-700/50" },
  low: { label: "LOW", className: "bg-green-900/40 text-green-400 border-green-700/50" },
};

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const cfg = config[priority] ?? config.medium;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}
