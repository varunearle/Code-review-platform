import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { pullRequests, reviewApprovals } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { randomId } from "@/lib/auth-utils";

const VALID_DECISIONS = ["approved", "changes_requested", "commented"] as const;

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
  const decision = body?.decision;
  if (!VALID_DECISIONS.includes(decision)) {
    return NextResponse.json({ error: "Invalid decision" }, { status: 400 });
  }

  if (pr.authorId === userId && decision !== "commented") {
    return NextResponse.json({ error: "You cannot approve or block your own PR" }, { status: 403 });
  }

  db.insert(reviewApprovals)
    .values({ id: randomId("rev"), prId: pr.id, reviewerId: userId, decision })
    .run();

  let newStatus = pr.status;
  if (decision === "approved") newStatus = "approved";
  if (decision === "changes_requested") newStatus = "changes_requested";

  db.update(pullRequests)
    .set({ status: newStatus, updatedAt: new Date() })
    .where(eq(pullRequests.id, pr.id))
    .run();

  return NextResponse.json({ prId: pr.id, status: newStatus, decision });
}
