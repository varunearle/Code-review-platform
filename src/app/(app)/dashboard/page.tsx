"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquare, GitBranch } from "lucide-react";
import { StatusBadge, RiskBadge } from "@/components/ui/badges";
import { UserAvatar } from "@/components/ui/avatar";
import { timeAgo } from "@/lib/utils";

type PrListItem = {
  id: string;
  number: number;
  title: string;
  status: string;
  riskLevel: string;
  branch: string;
  baseBranch: string;
  createdAt: string;
  updatedAt: string;
  authorName: string;
  authorAvatarColor: string;
  commentCount: number;
};

export default function DashboardPage() {
  const [prs, setPrs] = useState<PrListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/prs")
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load pull requests");
        return r.json();
      })
      .then((data) => {
        if (!cancelled) setPrs(data.pullRequests);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold">Pull Requests</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Live collaborative review — comments and presence sync in real time.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm p-4">
          {error}
        </div>
      )}

      {!prs && !error && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-neutral-900 border border-neutral-800 animate-pulse" />
          ))}
        </div>
      )}

      {prs && prs.length === 0 && (
        <div className="rounded-xl border border-neutral-800 bg-neutral-900 p-8 text-center text-neutral-500 text-sm">
          No pull requests yet.
        </div>
      )}

      <div className="space-y-3">
        {prs?.map((pr) => (
          <Link
            key={pr.id}
            href={`/pr/${pr.id}`}
            className="block rounded-xl border border-neutral-800 bg-neutral-900 hover:border-neutral-700 hover:bg-neutral-900/70 transition-colors p-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs text-neutral-500 font-mono">#{pr.number}</span>
                  <StatusBadge status={pr.status} />
                  <RiskBadge level={pr.riskLevel} />
                </div>
                <h2 className="font-medium text-neutral-100 truncate">{pr.title}</h2>
                <div className="flex items-center gap-3 mt-2 text-xs text-neutral-500">
                  <span className="flex items-center gap-1">
                    <GitBranch className="w-3.5 h-3.5" />
                    {pr.branch} → {pr.baseBranch}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5" />
                    {pr.commentCount}
                  </span>
                  <span>Updated {timeAgo(pr.updatedAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <UserAvatar name={pr.authorName} color={pr.authorAvatarColor} size={30} />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
