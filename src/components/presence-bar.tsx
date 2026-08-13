"use client";

import { UserAvatar } from "@/components/ui/avatar";
import type { PresenceEntry } from "@/lib/socket-client";

export function PresenceBar({ presence, selfUserId }: { presence: PresenceEntry[]; selfUserId: string }) {
  const others = presence.filter((p) => p.userId !== selfUserId);

  if (others.length === 0) {
    return <span className="text-xs text-neutral-600">Only you are viewing this PR</span>;
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex -space-x-2">
        {others.slice(0, 5).map((p) => (
          <UserAvatar key={p.socketId} name={p.name} color={p.avatarColor} size={26} />
        ))}
      </div>
      <span className="text-xs text-neutral-500">
        {others.length === 1 ? `${others[0].name} is viewing` : `${others.length} others viewing`}
      </span>
    </div>
  );
}
