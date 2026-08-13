"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { GitBranch, AlertTriangle, ShieldCheck, ShieldAlert } from "lucide-react";
import { StatusBadge, RiskBadge } from "@/components/ui/badges";
import { UserAvatar } from "@/components/ui/avatar";
import { PresenceBar } from "@/components/presence-bar";
import { FileDiff, type CommentT } from "@/components/file-diff";
import { getSocket, type PresenceEntry } from "@/lib/socket-client";
import { timeAgo, cn } from "@/lib/utils";

type FileT = {
  id: string;
  filename: string;
  status: "added" | "modified" | "removed";
  additions: number;
  deletions: number;
  patch: string;
  order: number;
};

type PrDetail = {
  id: string;
  number: number;
  title: string;
  description: string;
  status: string;
  riskLevel: string;
  riskSummary: string;
  branch: string;
  baseBranch: string;
  author: { name: string; avatarColor: string } | null;
};

type Approval = {
  id: string;
  decision: string;
  createdAt: string;
  reviewerName: string;
  reviewerAvatarColor: string;
};

export default function PrDetailPage() {
  const params = useParams<{ id: string }>();
  const prId = params.id;
  const { data: session } = useSession();
  const userId = (session?.user as { id?: string } | undefined)?.id;

  const [pr, setPr] = useState<PrDetail | null>(null);
  const [files, setFiles] = useState<FileT[]>([]);
  const [comments, setComments] = useState<CommentT[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [presence, setPresence] = useState<PresenceEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  const socketRef = useRef<ReturnType<typeof getSocket> | null>(null);

  const loadPr = useCallback(() => {
    fetch(`/api/prs/${prId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Failed to load pull request");
        return r.json();
      })
      .then((data) => {
        setPr(data.pr);
        setFiles(data.files);
        setComments(data.comments);
        setApprovals(data.approvals);
      })
      .catch((err) => setError(err.message));
  }, [prId]);

  useEffect(() => {
    loadPr();
  }, [loadPr]);

  useEffect(() => {
    if (!session?.user || !userId) return;
    const socket = getSocket();
    socketRef.current = socket;

    socket.emit("pr:join", {
      prId,
      userId,
      name: session.user.name,
      avatarColor: (session.user as { avatarColor?: string }).avatarColor || "#6366f1",
    });

    socket.on("presence:update", (list: PresenceEntry[]) => setPresence(list));
    socket.on("comment:new", (comment: CommentT & { prId: string }) => {
      if (comment.prId !== prId) return;
      setComments((prev) => (prev.some((c) => c.id === comment.id) ? prev : [...prev, comment]));
    });
    socket.on("comment:resolved", (data: { id: string; resolved: boolean; prId: string }) => {
      if (data.prId !== prId) return;
      setComments((prev) => prev.map((c) => (c.id === data.id ? { ...c, resolved: data.resolved } : c)));
    });
    socket.on("pr:status-changed", (data: { prId: string; status: string }) => {
      if (data.prId !== prId) return;
      setPr((prev) => (prev ? { ...prev, status: data.status } : prev));
      loadPr();
    });

    return () => {
      socket.off("presence:update");
      socket.off("comment:new");
      socket.off("comment:resolved");
      socket.off("pr:status-changed");
    };
  }, [prId, session, userId, loadPr]);

  function handleCursorMove(fileId: string, line: number | null) {
    socketRef.current?.emit("cursor:move", { prId, fileId, line });
  }

  async function handleAddComment(args: { fileId: string; lineNumber: number; body: string; parentId?: string }) {
    const res = await fetch(`/api/prs/${prId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to post comment");
      return;
    }
    const data = await res.json();
    setComments((prev) => [...prev, data.comment]);
    socketRef.current?.emit("comment:new", { ...data.comment, prId });
  }

  async function handleToggleResolve(commentId: string) {
    const res = await fetch(`/api/comments/${commentId}/resolve`, { method: "POST" });
    if (!res.ok) return;
    const data = await res.json();
    setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, resolved: data.resolved } : c)));
    socketRef.current?.emit("comment:resolved", data);
  }

  async function handleReview(decision: "approved" | "changes_requested") {
    setSubmittingReview(true);
    setError(null);
    const res = await fetch(`/api/prs/${prId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await res.json();
    setSubmittingReview(false);
    if (!res.ok) {
      setError(data.error || "Failed to submit review");
      return;
    }
    socketRef.current?.emit("pr:status-changed", { prId, status: data.status });
    loadPr();
  }

  if (error && !pr) {
    return <div className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm p-4">{error}</div>;
  }

  if (!pr) {
    return (
      <div className="space-y-3">
        <div className="h-8 w-2/3 rounded bg-neutral-900 animate-pulse" />
        <div className="h-40 rounded-xl bg-neutral-900 animate-pulse" />
      </div>
    );
  }

  const isAuthor = pr.author && userId;

  return (
    <div>
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-sm p-3 mb-4">{error}</div>
      )}

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-sm text-neutral-500 font-mono">#{pr.number}</span>
          <StatusBadge status={pr.status} />
          <RiskBadge level={pr.riskLevel} />
        </div>
        <h1 className="text-2xl font-semibold">{pr.title}</h1>
        {pr.description && <p className="text-neutral-400 text-sm mt-2">{pr.description}</p>}

        <div className="flex items-center gap-4 mt-3 text-xs text-neutral-500">
          {pr.author && (
            <span className="flex items-center gap-1.5">
              <UserAvatar name={pr.author.name} color={pr.author.avatarColor} size={18} /> {pr.author.name}
            </span>
          )}
          <span className="flex items-center gap-1">
            <GitBranch className="w-3.5 h-3.5" />
            {pr.branch} → {pr.baseBranch}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between mb-4 rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2.5">
        <PresenceBar presence={presence} selfUserId={userId || ""} />
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleReview("changes_requested")}
            disabled={submittingReview || !isAuthor || pr.author === null}
            className="text-xs px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-400 disabled:opacity-40 flex items-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" /> Request changes
          </button>
          <button
            onClick={() => handleReview("approved")}
            disabled={submittingReview}
            className="text-xs px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 disabled:opacity-40 flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Approve
          </button>
        </div>
      </div>

      <div
        className={cn(
          "rounded-xl border px-4 py-3 mb-6 flex items-start gap-3 text-sm",
          pr.riskLevel === "high" && "border-red-500/30 bg-red-500/5 text-red-300",
          pr.riskLevel === "medium" && "border-amber-500/30 bg-amber-500/5 text-amber-300",
          pr.riskLevel === "low" && "border-neutral-800 bg-neutral-900 text-neutral-400"
        )}
      >
        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
        <div>
          <span className="font-medium">Automated risk analysis: </span>
          {pr.riskSummary}
        </div>
      </div>

      {approvals.length > 0 && (
        <div className="mb-6 space-y-2">
          {approvals.map((a) => (
            <div key={a.id} className="flex items-center gap-2 text-sm text-neutral-400">
              <UserAvatar name={a.reviewerName} color={a.reviewerAvatarColor} size={20} />
              <span className="font-medium text-neutral-300">{a.reviewerName}</span>
              {a.decision === "approved" && <span className="text-emerald-400">approved these changes</span>}
              {a.decision === "changes_requested" && <span className="text-amber-400">requested changes</span>}
              {a.decision === "commented" && <span>commented</span>}
              <span className="text-xs text-neutral-600">{timeAgo(a.createdAt)}</span>
            </div>
          ))}
        </div>
      )}

      <h2 className="text-sm font-semibold text-neutral-300 mb-3">
        {files.length} file{files.length !== 1 ? "s" : ""} changed
      </h2>
      {files.map((f) => (
        <FileDiff
          key={f.id}
          fileId={f.id}
          filename={f.filename}
          status={f.status}
          additions={f.additions}
          deletions={f.deletions}
          patch={f.patch}
          comments={comments}
          onAddComment={handleAddComment}
          onToggleResolve={handleToggleResolve}
          onCursorMove={handleCursorMove}
        />
      ))}
    </div>
  );
}
