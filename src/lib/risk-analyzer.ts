type FileForAnalysis = {
  filename: string;
  status: "added" | "modified" | "removed";
  additions: number;
  deletions: number;
  patch: string;
};

const SENSITIVE_PATH_PATTERNS = [
  /auth/i,
  /payment/i,
  /billing/i,
  /pricing/i,
  /price/i,
  /discount/i,
  /security/i,
  /permission/i,
  /migration/i,
  /\.env/i,
  /secret/i,
  /api\/.*route/i,
];

const RISKY_CODE_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /eval\(/, reason: "uses eval()" },
  { pattern: /dangerouslySetInnerHTML/, reason: "renders raw HTML (XSS surface)" },
  { pattern: /process\.env\.\w+\s*=/, reason: "mutates environment variables at runtime" },
  { pattern: /DROP\s+TABLE/i, reason: "contains a destructive SQL statement" },
  { pattern: /DELETE\s+FROM(?!.*WHERE)/i, reason: "unfiltered DELETE statement" },
  { pattern: /TODO|FIXME|XXX/, reason: "leaves an unresolved TODO/FIXME in the diff" },
  { pattern: /console\.log/, reason: "leaves debug console.log statements" },
  { pattern: /any(?=[\s,;\)\]])/, reason: "introduces TypeScript `any`, weakening type safety" },
];

export type RiskAnalysis = {
  level: "low" | "medium" | "high";
  score: number;
  summary: string;
  findings: string[];
};

export function analyzeRisk(files: FileForAnalysis[]): RiskAnalysis {
  let score = 0;
  const findings: string[] = [];

  const totalChanges = files.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (totalChanges > 300) {
    score += 3;
    findings.push(`Large changeset (${totalChanges} lines) — harder to review thoroughly in one pass.`);
  } else if (totalChanges > 100) {
    score += 1;
    findings.push(`Medium-sized changeset (${totalChanges} lines).`);
  }

  const touchedSensitive = files.filter((f) =>
    SENSITIVE_PATH_PATTERNS.some((p) => p.test(f.filename))
  );
  if (touchedSensitive.length > 0) {
    score += 2 * touchedSensitive.length;
    findings.push(
      `Touches sensitive area(s): ${touchedSensitive.map((f) => f.filename).join(", ")}.`
    );
  }

  const hasTests = files.some((f) => /test|spec/i.test(f.filename));
  const touchesLogic = files.some(
    (f) => !/test|spec/i.test(f.filename) && (f.status === "modified" || f.status === "added")
  );
  if (touchesLogic && !hasTests) {
    score += 2;
    findings.push("No test files included alongside logic changes.");
  } else if (hasTests) {
    score -= 1;
    findings.push("Includes test coverage for the change.");
  }

  const removedFiles = files.filter((f) => f.status === "removed");
  if (removedFiles.length > 0) {
    score += 1;
    findings.push(`Removes file(s): ${removedFiles.map((f) => f.filename).join(", ")}.`);
  }

  for (const file of files) {
    for (const { pattern, reason } of RISKY_CODE_PATTERNS) {
      if (pattern.test(file.patch)) {
        score += 1;
        findings.push(`${file.filename}: ${reason}.`);
      }
    }
  }

  score = Math.max(0, score);
  const level: RiskAnalysis["level"] = score >= 6 ? "high" : score >= 3 ? "medium" : "low";

  const summary =
    findings.length > 0
      ? findings.slice(0, 4).join(" ")
      : "No notable risk signals detected — small, well-scoped, test-covered change.";

  return { level, score, summary, findings };
}
