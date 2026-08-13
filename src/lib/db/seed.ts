import { db, sqlite } from "./index";
import { users, pullRequests, prFiles, comments, reviewApprovals } from "./schema";
import { hashPassword, randomId } from "../auth-utils";

const SAMPLE_PATCH_1 = `@@ -12,7 +12,7 @@ export function calculateDiscount(price: number, tier: CustomerTier): number {
   if (tier === "enterprise") {
-    return price * 0.15;
+    return price * 0.20;
   }
   if (tier === "pro") {
     return price * 0.10;
@@ -24,6 +24,10 @@ export function calculateDiscount(price: number, tier: CustomerTier): number {
   return 0;
 }
 
+export function calculateBulkDiscount(price: number, quantity: number): number {
+  if (quantity >= 100) return price * 0.25;
+  if (quantity >= 50) return price * 0.15;
+  return 0;
+}
+
 export function applyTax(price: number, region: Region): number {
   const rate = TAX_RATES[region] ?? 0.08;
   return price * (1 + rate);`;

const SAMPLE_PATCH_2 = `@@ -1,5 +1,6 @@
 import { NextRequest, NextResponse } from "next/server";
 import { db } from "@/lib/db";
+import { rateLimit } from "@/lib/rate-limit";
 
 export async function POST(req: NextRequest) {
+  const limited = await rateLimit(req);
+  if (limited) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
   const body = await req.json();
-  const result = await db.insert(orders).values(body);
+  if (!body.customerId || !body.items?.length) {
+    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
+  }
+  const result = await db.insert(orders).values(body);
   return NextResponse.json(result);
 }`;

const SAMPLE_PATCH_3 = `@@ -0,0 +1,18 @@
+import { describe, it, expect } from "vitest";
+import { calculateBulkDiscount } from "../pricing";
+
+describe("calculateBulkDiscount", () => {
+  it("gives 25% off for 100+ units", () => {
+    expect(calculateBulkDiscount(200, 100)).toBe(50);
+  });
+
+  it("gives 15% off for 50-99 units", () => {
+    expect(calculateBulkDiscount(200, 60)).toBe(30);
+  });
+
+  it("gives no discount below 50 units", () => {
+    expect(calculateBulkDiscount(200, 10)).toBe(0);
+  });
+});
+`;

async function main() {
  console.log("Seeding database...");

  const demoUsers = [
    { id: randomId("usr"), name: "Vsrun", email: "vsrun@demo.dev", avatarColor: "#6366f1" },
    { id: randomId("usr"), name: "Priya Nair", email: "priya@demo.dev", avatarColor: "#ec4899" },
    { id: randomId("usr"), name: "Alex Chen", email: "alex@demo.dev", avatarColor: "#14b8a6" },
    { id: randomId("usr"), name: "Jordan Blake", email: "jordan@demo.dev", avatarColor: "#f59e0b" },
  ];

  const passwordHash = await hashPassword("demo1234");

  for (const u of demoUsers) {
    db.insert(users)
      .values({ ...u, passwordHash })
      .onConflictDoNothing()
      .run();
  }

  const [author, reviewer1, reviewer2] = demoUsers;

  const prId = randomId("pr");
  db.insert(pullRequests)
    .values({
      id: prId,
      number: 142,
      title: "Add bulk discount tiers and harden order creation endpoint",
      description:
        "Introduces a bulk-discount calculation for large orders and adds input validation + rate limiting to the order creation API. Includes unit tests for the new pricing logic.",
      authorId: author.id,
      status: "open",
      branch: "feature/bulk-discounts",
      baseBranch: "main",
      riskLevel: "medium",
      riskSummary:
        "Touches revenue-affecting pricing logic and a public write endpoint. Discount math is covered by new tests. The rate-limit import has no visible implementation in this diff — verify src/lib/rate-limit.ts exists before merge.",
    })
    .run();

  const file1 = randomId("file");
  const file2 = randomId("file");
  const file3 = randomId("file");

  db.insert(prFiles)
    .values([
      {
        id: file1,
        prId,
        filename: "src/lib/pricing.ts",
        status: "modified",
        additions: 8,
        deletions: 1,
        patch: SAMPLE_PATCH_1,
        order: 0,
      },
      {
        id: file2,
        prId,
        filename: "src/app/api/orders/route.ts",
        status: "modified",
        additions: 6,
        deletions: 1,
        patch: SAMPLE_PATCH_2,
        order: 1,
      },
      {
        id: file3,
        prId,
        filename: "src/lib/__tests__/pricing.test.ts",
        status: "added",
        additions: 18,
        deletions: 0,
        patch: SAMPLE_PATCH_3,
        order: 2,
      },
    ])
    .run();

  const c1 = randomId("cmt");
  db.insert(comments)
    .values({
      id: c1,
      prId,
      fileId: file1,
      lineNumber: 15,
      authorId: reviewer1.id,
      body: "Enterprise discount jumping from 15% to 20% — was this signed off by finance, or is that a typo?",
      resolved: false,
    })
    .run();

  db.insert(comments)
    .values({
      id: randomId("cmt"),
      prId,
      fileId: file1,
      lineNumber: 15,
      authorId: author.id,
      body: "Confirmed with finance in the pricing doc, linked in the PR description. Intentional.",
      parentId: c1,
      resolved: false,
    })
    .run();

  db.insert(comments)
    .values({
      id: randomId("cmt"),
      prId,
      fileId: file2,
      lineNumber: 5,
      authorId: reviewer2.id,
      body: "rate-limit import — I don't see src/lib/rate-limit.ts in this diff. Is it in a separate PR already merged?",
      resolved: false,
    })
    .run();

  db.insert(reviewApprovals)
    .values({
      id: randomId("rev"),
      prId,
      reviewerId: reviewer1.id,
      decision: "commented",
    })
    .run();

  console.log("Seed complete.");
  console.log("Demo accounts (password for all: demo1234):");
  demoUsers.forEach((u) => console.log(`  ${u.email}`));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => sqlite.close());
