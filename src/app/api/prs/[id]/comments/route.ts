import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { comments, pullRequests, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { randomId } from "@/lib/auth-utils";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = (session.user as { id?: string }).id;
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pr = db.select().from(pullRequests).where(eq(pullRequests.id, params.id)).get();
  if (!pr) {
    return NextResponse.json({ error: "PR not found" }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body.body !== "string" || !body.body.trim()) {
    return NextResponse.json({ error: "Comment body is required" }, { status: 400 });
  }
  if (body.body.length > 4000) {
    return NextResponse.json({ error: "Comment too long (max 4000 chars)" }, { status: 400 });
  }

  const id = randomId("cmt");
  db.insert(comments)
    .values({
      id,
      prId: pr.id,
      fileId: body.fileId ?? null,
      lineNumber: typeof body.lineNumber === "number" ? body.lineNumber : null,
      authorId: userId,
      body: body.body.trim(),
      parentId: body.parentId ?? null,
      resolved: false,
    })
    .run();

  const author = db.select().from(users).where(eq(users.id, userId)).get();

  const created = db.select().from(comments).where(eq(comments.id, id)).get();

  return NextResponse.json({
    comment: {
      ...created,
      authorName: author?.name,
      authorAvatarColor: author?.avatarColor,
    },
  });
}
