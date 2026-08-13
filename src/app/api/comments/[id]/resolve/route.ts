import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { comments } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = db.select().from(comments).where(eq(comments.id, params.id)).get();
  if (!existing) {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  const nextState = !existing.resolved;
  db.update(comments).set({ resolved: nextState }).where(eq(comments.id, params.id)).run();

  return NextResponse.json({ id: params.id, resolved: nextState, prId: existing.prId });
}
