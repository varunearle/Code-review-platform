import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pullRequests, prFiles, comments, users, reviewApprovals } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { analyzeRisk } from "@/lib/risk-analyzer";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pr = db.select().from(pullRequests).where(eq(pullRequests.id, params.id)).get();
  if (!pr) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const author = db
    .select({ id: users.id, name: users.name, email: users.email, avatarColor: users.avatarColor })
    .from(users)
    .where(eq(users.id, pr.authorId))
    .get();

  const files = db
    .select()
    .from(prFiles)
    .where(eq(prFiles.prId, pr.id))
    .orderBy(asc(prFiles.order))
    .all();

  const prComments = db
    .select({
      id: comments.id,
      fileId: comments.fileId,
      lineNumber: comments.lineNumber,
      body: comments.body,
      parentId: comments.parentId,
      resolved: comments.resolved,
      createdAt: comments.createdAt,
      authorId: comments.authorId,
      authorName: users.name,
      authorAvatarColor: users.avatarColor,
    })
    .from(comments)
    .leftJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.prId, pr.id))
    .orderBy(asc(comments.createdAt))
    .all();

  const approvals = db
    .select({
      id: reviewApprovals.id,
      decision: reviewApprovals.decision,
      createdAt: reviewApprovals.createdAt,
      reviewerName: users.name,
      reviewerAvatarColor: users.avatarColor,
    })
    .from(reviewApprovals)
    .leftJoin(users, eq(reviewApprovals.reviewerId, users.id))
    .where(eq(reviewApprovals.prId, pr.id))
    .all();

  // Recompute risk live from current file contents so it reflects reality, not just the seed.
  const liveRisk = analyzeRisk(
    files.map((f) => ({
      filename: f.filename,
      status: f.status,
      additions: f.additions,
      deletions: f.deletions,
      patch: f.patch,
    }))
  );

  return NextResponse.json({
    pr: { ...pr, author, riskLevel: liveRisk.level, riskSummary: liveRisk.summary },
    files,
    comments: prComments,
    approvals,
    currentUserId: (session.user as { id?: string }).id,
  });
}
