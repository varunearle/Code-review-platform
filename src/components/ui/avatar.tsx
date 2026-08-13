import { initials } from "@/lib/utils";

export function UserAvatar({
  name,
  color,
  size = 28,
}: {
  name: string;
  color: string;
  size?: number;
}) {
  return (
    <div
      title={name}
      style={{ backgroundColor: color, width: size, height: size, fontSize: size * 0.38 }}
      className="rounded-full flex items-center justify-center font-semibold text-white shrink-0 ring-2 ring-neutral-950"
    >
      {initials(name)}
    </div>
  );
}
