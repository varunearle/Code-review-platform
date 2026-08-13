"use client";

import { useState } from "react";
import { parsePatch } from "@/lib/diff-parser";
import { cn, timeAgo } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { MessageSquarePlus, Check, CornerDownRight } from "lucide-react";

export type CommentT = {
  id: string;
  fileId: string | null;
  lineNumber: number | null;
  body: string;
  parentId: string | null;
  resolved: boolean;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorAvatarColor: string;
};

export function FileDiff({
  fileId,
  filename,
  status,
  additions,
  deletions,
  patch,
  comments,
  onAddComment,
  onToggleResolve,
  onCursorMove,
}: {
  fileId: string;
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
  comments: CommentT[];
  onAddComment: (args: { fileId: string; lineNumber: number; body: string; parentId?: string }) => void;
  onToggleResolve: (commentId: string) => void;
  onCursorMove: (fileId: string, line: number | null) => void;
}) {
  const hunks = parsePatch(patch);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState<Record<string, string>>({});
  const [collapsed, setCollapsed] = useState(false);

  const commentsByLine = new Map<number, CommentT[]>();
  for (const c of comments) {
    if (c.fileId !== fileId || c.lineNumber === null || c.parentId) continue;
    if (!commentsByLine.has(c.lineNumber)) commentsByLine.set(c.lineNumber, []);
    commentsByLine.get(c.lineNumber)!.push(c);
  }
  const repliesByParent = new Map<string, CommentT[]>();
  for (const c of comments) {
    if (!c.parentId) continue;
    if (!repliesByParent.has(c.parentId)) repliesByParent.set(c.parentId, []);
    repliesByParent.get(c.parentId)!.push(c);
  }

  function submitLineComment(line: number) {
    if (!draft.trim()) return;
    onAddComment({ fileId, lineNumber: line, body: draft });
    setDraft("");
    setActiveLine(null);
  }

  function submitReply(parentId: string, line: number) {
    const body = replyDraft[parentId];
    if (!body?.trim()) return;
    onAddComment({ fileId, lineNumber: line, body, parentId });
    setReplyDraft((d) => ({ ...d, [parentId]: "" }));
  }

  return (
    <div className="rounded-xl border border-neutral-800 overflow-hidden mb-4">
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-neutral-900 hover:bg-neutral-900/70 transition-colors text-left"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              "text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded",
              status === "added" && "bg-emerald-500/15 text-emerald-400",
              status === "modified" && "bg-amber-500/15 text-amber-400",
              status === "removed" && "bg-red-500/15 text-red-400"
            )}
          >
            {status}
          </span>
          <span className="font-mono text-sm text-neutral-200 truncate">{filename}</span>
        </div>
        <span className="text-xs font-mono shrink-0 ml-3">
          <span className="text-emerald-400">+{additions}</span>{" "}
          <span className="text-red-400">-{deletions}</span>
        </span>
      </button>

      {!collapsed && (
        <div className="bg-neutral-950 font-mono text-xs overflow-x-auto">
          {hunks.map((hunk, hi) => (
            <div key={hi}>
              <div className="px-4 py-1 bg-neutral-900/60 text-neutral-500 select-none">{hunk.header}</div>
              {hunk.lines.map((line) => {
                const lineKey = line.newLine ?? line.oldLine ?? 0;
                const lineComments = commentsByLine.get(lineKey) ?? [];
                return (
                  <div key={line.key} className="group">
                    <div
                      onMouseEnter={() => onCursorMove(fileId, lineKey)}
                      onMouseLeave={() => onCursorMove(fileId, null)}
                      className={cn(
                        "flex hover:bg-neutral-900/50",
                        line.type === "add" && "bg-emerald-500/10",
                        line.type === "remove" && "bg-red-500/10"
                      )}
                    >
                      <span className="w-10 text-right pr-2 text-neutral-600 select-none shrink-0">
                        {line.oldLine ?? ""}
                      </span>
                      <span className="w-10 text-right pr-2 text-neutral-600 select-none shrink-0">
                        {line.newLine ?? ""}
                      </span>
                      <span
                        className={cn(
                          "pl-1 pr-1 select-none shrink-0",
                          line.type === "add" && "text-emerald-400",
                          line.type === "remove" && "text-red-400",
                          line.type === "context" && "text-neutral-700"
                        )}
                      >
                        {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                      </span>
                      <span className="whitespace-pre flex-1 py-0.5 text-neutral-300">{line.content || " "}</span>
                      <button
                        onClick={() => setActiveLine(activeLine === lineKey ? null : lineKey)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity px-2 text-neutral-500 hover:text-indigo-400 shrink-0"
                        title="Add comment"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {lineComments.map((c) => (
                      <div key={c.id} className="border-y border-neutral-800 bg-neutral-900/80 px-4 py-3 font-sans">
                        <CommentThread
                          comment={c}
                          replies={repliesByParent.get(c.id) ?? []}
                          onToggleResolve={onToggleResolve}
                          replyValue={replyDraft[c.id] ?? ""}
                          onReplyChange={(v) => setReplyDraft((d) => ({ ...d, [c.id]: v }))}
                          onSubmitReply={() => submitReply(c.id, lineKey)}
                        />
                      </div>
                    ))}

                    {activeLine === lineKey && (
                      <div className="border-y border-indigo-500/30 bg-indigo-500/5 px-4 py-3 font-sans">
                        <textarea
                          autoFocus
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          placeholder="Leave a comment..."
                          className="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm outline-none focus:border-indigo-500 resize-none"
                          rows={2}
                        />
                        <div className="flex justify-end gap-2 mt-2">
                          <button
                            onClick={() => setActiveLine(null)}
                            className="text-xs px-3 py-1.5 rounded-lg text-neutral-400 hover:text-neutral-200"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={() => submitLineComment(lineKey)}
                            className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-medium"
                          >
                            Comment
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CommentThread({
  comment,
  replies,
  onToggleResolve,
  replyValue,
  onReplyChange,
  onSubmitReply,
}: {
  comment: CommentT;
  replies: CommentT[];
  onToggleResolve: (id: string) => void;
  replyValue: string;
  onReplyChange: (v: string) => void;
  onSubmitReply: () => void;
}) {
  return (
    <div className={cn("rounded-lg", comment.resolved && "opacity-60")}>
      <div className="flex items-start gap-2.5">
        <UserAvatar name={comment.authorName} color={comment.authorAvatarColor} size={24} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">{comment.authorName}</span>
            <span className="text-xs text-neutral-500">{timeAgo(comment.createdAt)}</span>
            {comment.resolved && (
              <span className="text-[10px] uppercase font-semibold text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" /> Resolved
              </span>
            )}
          </div>
          <p className="text-sm text-neutral-300 mt-0.5 whitespace-pre-wrap break-words">{comment.body}</p>

          {replies.map((r) => (
            <div key={r.id} className="flex items-start gap-2 mt-2.5 pl-3 border-l-2 border-neutral-800">
              <CornerDownRight className="w-3 h-3 text-neutral-600 mt-1.5 shrink-0" />
              <UserAvatar name={r.authorName} color={r.authorAvatarColor} size={20} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium">{r.authorName}</span>
                  <span className="text-xs text-neutral-500">{timeAgo(r.createdAt)}</span>
                </div>
                <p className="text-xs text-neutral-300 mt-0.5 whitespace-pre-wrap break-words">{r.body}</p>
              </div>
            </div>
          ))}

          <div className="flex items-center gap-2 mt-2.5">
            <input
              value={replyValue}
              onChange={(e) => onReplyChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onSubmitReply();
              }}
              placeholder="Reply..."
              className="flex-1 text-xs rounded-lg bg-neutral-800 border border-neutral-700 px-2.5 py-1.5 outline-none focus:border-indigo-500"
            />
            <button
              onClick={onSubmitReply}
              className="text-xs px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 shrink-0"
            >
              Reply
            </button>
            <button
              onClick={() => onToggleResolve(comment.id)}
              className={cn(
                "text-xs px-2.5 py-1.5 rounded-lg shrink-0",
                comment.resolved
                  ? "bg-neutral-800 hover:bg-neutral-700 text-neutral-300"
                  : "bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400"
              )}
            >
              {comment.resolved ? "Reopen" : "Resolve"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
