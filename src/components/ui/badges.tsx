import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<string, string> = {
  open: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  changes_requested: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  merged: "bg-purple-500/15 text-purple-400 border-purple-500/30",
};

const STATUS_LABELS: Record<string, string> = {
  open: "Open",
  approved: "Approved",
  changes_requested: "Changes requested",
  merged: "Merged",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "text-xs px-2 py-0.5 rounded-full border font-medium",
        STATUS_STYLES[status] ?? STATUS_STYLES.open
      )}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

const RISK_STYLES: Record<string, string> = {
  low: "bg-neutral-500/15 text-neutral-300 border-neutral-500/30",
  medium: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  high: "bg-red-500/15 text-red-400 border-red-500/30",
};

export function RiskBadge({ level }: { level: string }) {
  return (
    <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium capitalize", RISK_STYLES[level] ?? RISK_STYLES.low)}>
      {level} risk
    </span>
  );
}
