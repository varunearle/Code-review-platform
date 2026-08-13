export type DiffLine = {
  type: "add" | "remove" | "context";
  content: string;
  oldLine: number | null;
  newLine: number | null;
  key: string;
};

export type DiffHunk = {
  header: string;
  lines: DiffLine[];
};

const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;

export function parsePatch(patch: string): DiffHunk[] {
  const lines = patch.split("\n");
  const hunks: DiffHunk[] = [];
  let current: DiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;
  let idx = 0;

  for (const raw of lines) {
    const match = HUNK_HEADER.exec(raw);
    if (match) {
      oldLine = parseInt(match[1], 10);
      newLine = parseInt(match[3], 10);
      current = { header: raw, lines: [] };
      hunks.push(current);
      continue;
    }
    if (!current) continue;

    if (raw.startsWith("+")) {
      current.lines.push({
        type: "add",
        content: raw.slice(1),
        oldLine: null,
        newLine: newLine,
        key: `${idx++}`,
      });
      newLine++;
    } else if (raw.startsWith("-")) {
      current.lines.push({
        type: "remove",
        content: raw.slice(1),
        oldLine: oldLine,
        newLine: null,
        key: `${idx++}`,
      });
      oldLine++;
    } else if (raw.startsWith(" ") || raw === "") {
      current.lines.push({
        type: "context",
        content: raw.slice(1),
        oldLine: oldLine,
        newLine: newLine,
        key: `${idx++}`,
      });
      oldLine++;
      newLine++;
    }
    // lines like "\ No newline at end of file" are ignored
  }

  return hunks;
}
