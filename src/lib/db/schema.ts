import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { relations, sql } from "drizzle-orm";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  avatarColor: text("avatar_color").notNull().default("#6366f1"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const pullRequests = sqliteTable("pull_requests", {
  id: text("id").primaryKey(),
  number: integer("number").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id),
  status: text("status", { enum: ["open", "approved", "changes_requested", "merged"] })
    .notNull()
    .default("open"),
  branch: text("branch").notNull(),
  baseBranch: text("base_branch").notNull().default("main"),
  riskLevel: text("risk_level", { enum: ["low", "medium", "high"] }).notNull().default("low"),
  riskSummary: text("risk_summary").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const prFiles = sqliteTable("pr_files", {
  id: text("id").primaryKey(),
  prId: text("pr_id")
    .notNull()
    .references(() => pullRequests.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  status: text("status", { enum: ["added", "modified", "removed"] }).notNull(),
  additions: integer("additions").notNull().default(0),
  deletions: integer("deletions").notNull().default(0),
  patch: text("patch").notNull(),
  order: integer("order").notNull().default(0),
});

export const comments = sqliteTable("comments", {
  id: text("id").primaryKey(),
  prId: text("pr_id")
    .notNull()
    .references(() => pullRequests.id, { onDelete: "cascade" }),
  fileId: text("file_id").references(() => prFiles.id, { onDelete: "cascade" }),
  lineNumber: integer("line_number"),
  authorId: text("author_id")
    .notNull()
    .references(() => users.id),
  body: text("body").notNull(),
  parentId: text("parent_id"),
  resolved: integer("resolved", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const reviewApprovals = sqliteTable("review_approvals", {
  id: text("id").primaryKey(),
  prId: text("pr_id")
    .notNull()
    .references(() => pullRequests.id, { onDelete: "cascade" }),
  reviewerId: text("reviewer_id")
    .notNull()
    .references(() => users.id),
  decision: text("decision", { enum: ["approved", "changes_requested", "commented"] }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const usersRelations = relations(users, ({ many }) => ({
  pullRequests: many(pullRequests),
  comments: many(comments),
}));

export const pullRequestsRelations = relations(pullRequests, ({ one, many }) => ({
  author: one(users, { fields: [pullRequests.authorId], references: [users.id] }),
  files: many(prFiles),
  comments: many(comments),
  approvals: many(reviewApprovals),
}));

export const prFilesRelations = relations(prFiles, ({ one, many }) => ({
  pullRequest: one(pullRequests, { fields: [prFiles.prId], references: [pullRequests.id] }),
  comments: many(comments),
}));

export const commentsRelations = relations(comments, ({ one }) => ({
  pullRequest: one(pullRequests, { fields: [comments.prId], references: [pullRequests.id] }),
  file: one(prFiles, { fields: [comments.fileId], references: [prFiles.id] }),
  author: one(users, { fields: [comments.authorId], references: [users.id] }),
}));
