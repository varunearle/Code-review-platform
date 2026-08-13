"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { GitPullRequest, LogOut } from "lucide-react";
import { UserAvatar } from "@/components/ui/avatar";

export function Topbar() {
  const { data: session } = useSession();

  return (
    <header className="border-b border-neutral-800 bg-neutral-950/80 backdrop-blur sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <GitPullRequest className="w-5 h-5 text-indigo-400" />
          <span className="font-semibold text-sm">CodeReview</span>
        </Link>

        {session?.user && (
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <UserAvatar
                name={session.user.name || "?"}
                color={(session.user as { avatarColor?: string }).avatarColor || "#6366f1"}
                size={26}
              />
              <span className="text-sm text-neutral-300">{session.user.name}</span>
            </div>
            <button
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="text-neutral-400 hover:text-neutral-200 transition-colors"
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
