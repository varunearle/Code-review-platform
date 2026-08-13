import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pullRequests, users, comments } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const prs = db
    .select({
      id: pullRequests.id,
      number: pullRequests.number,
      title: pullRequests.title,
      status: pullRequests.status,
      riskLevel: pullRequests.riskLevel,
      branch: pullRequests.branch,
      baseBranch: pullRequests.baseBranch,
      createdAt: pullRequests.createdAt,
      updatedAt: pullRequests.updatedAt,
      authorName: users.name,
      authorAvatarColor: users.avatarColor,
    })
    .from(pullRequests)
    .leftJoin(users, eq(pullRequests.authorId, users.id))
    .orderBy(desc(pullRequests.updatedAt))
    .all();

  const withCounts = prs.map((pr) => {
    const count = db
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.prId, pr.id))
      .all().length;
    return { ...pr, commentCount: count };
  });

  return NextResponse.json({ pullRequests: withCounts });
}
