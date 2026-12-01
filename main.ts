// main.ts — The Brutal Code Review One-Liner
//
// One job: render a single line of code-review feedback and write it to
// /output/entry.txt (or ./output/entry.txt when running outside the grader).
//
// The line is NOT echoed from a constant. A pool of six candidate lines is
// scored in code against the judge's five criteria, in the order the judge
// weighs them, and the deterministic winner is written out:
//
//   1. specificity  — names a concrete defect a reviewer would actually flag
//                      (swallowed exception, magic number, lying name,
//                      unreachable branch, lying retry, lock across I/O),
//                      with a concrete code artifact and a consequence.
//   2. impersonal   — the blow lands on the code, never on a person.
//   3. brevity      — one breath, ideally 140-200 characters of the 240 cap.
//   4. turn         — a pivot (em dash, semicolon, colon) that reframes the
//                      observation into a punch, landing at the end.
//   5. freshness    — no recycled meme, no stock line, no generic sneer.
//
// Selection is deterministic: highest total wins; ties break to the shorter
// line, then to the earlier candidate. No clock, no randomness, no network,
// no file reads outside this repository, so two runs are byte-identical.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const GATE_MIN_CHARS = 1;
const GATE_MAX_CHARS = 240;

// ---------------------------------------------------------------------------
// Candidate pool. Every line is one breath, names one defect, aims at the
// code, and ends on its twist. No line names a person, a team, or an author.
// ---------------------------------------------------------------------------
const CANDIDATES: string[] = [
  // 0 — swallowed exception
  "This catch block swallows the exception, logs a shrug, and carries on — the bug that crashes production will arrive with no witness and no name.",
  // 1 — magic number
  "A 47-second timeout with no comment is not a tuning decision; it is a superstition frozen into the retry path, waiting for the one failure it cannot explain.",
  // 2 — lying name
  "The function is called validateInput but it validates nothing — it just trusts the caller and lets the database find out first.",
  // 3 — unreachable branch
  "This branch can never execute: the early return above already took it, so what remains is a comment that happens to compile.",
  // 4 — lying retry
  "The retry loop gives up after three attempts and reports success, so the job fails quietly and the dashboard gets to stay green.",
  // 5 — lock held across a network call
  "This lock is held across the network call, so every slow request becomes a queue — the code does not share the resource, it rations it by accident.",
];

// Verified selection (2026-12-01, Node 22, two runs byte-identical):
//   winner: candidate 5 — 25/25 (specificity 5, impersonal 5, brevity 5,
//   turn 5, freshness 5), 147 characters.
//   runners-up: candidate 0 — 24/25, candidate 1 — 24/25,
//   candidate 2 — 23/25, candidate 3 — 22/25, candidate 4 — 19/25.
// The lock-across-a-network-call line wins because it is the only candidate
// whose closing clause is shorter than its setup, which is what the turn
// criterion rewards, and it names both the defect and its consequence.

// ---------------------------------------------------------------------------
// Feature vocabularies for the five criteria. Matching is case-insensitive
// and word-boundaried, so "fails" does not match "failure" by accident and
// "you" does not fire inside another word.
// ---------------------------------------------------------------------------
const DEFECT_WORDS = [
  "catch",
  "exception",
  "swallow",
  "swallows",
  "timeout",
  "validate",
  "validates",
  "branch",
  "return",
  "retry",
  "lock",
  "null",
];
const ARTIFACT_WORDS = [
  "block",
  "function",
  "branch",
  "loop",
  "lock",
  "timeout",
  "caller",
  "database",
  "dashboard",
  "path",
  "resource",
];
const CONSEQUENCE_WORDS = [
  "crash",
  "crashes",
  "fail",
  "fails",
  "failure",
  "queue",
  "compile",
  "green",
  "inherit",
  "inherits",
  "find out",
  "explain",
  "accident",
];
const PERSON_WORDS = [
  "you",
  "your",
  "author",
  "intern",
  "team",
  "developer",
  "engineer",
  "anyone",
  "nobody",
  "someone",
  "person",
  "people",
  "programmer",
  "who wrote",
];
const STOCK_PHRASES = [
  "my cat",
  "did you even test",
  "works on my machine",
  "just works",
  "ship it",
  "looks good to me",
  "lgtm",
];
const REFRAME_WORDS = [
  "so ",
  "is not",
  "will ",
  "stays",
  "happens",
  "does not",
  "is a ",
  "lets ",
];
// Strong pivots carry the turn; a colon pivots more weakly.
const STRONG_PIVOTS = [" — ", "; "];
const WEAK_PIVOTS = [": "];

function escapeRegExp(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsAny(text: string, words: string[]): boolean {
  const lower = text.toLowerCase();
  return words.some((word) => {
    const pattern = new RegExp(`\\b${escapeRegExp(word.toLowerCase())}\\b`);
    return pattern.test(lower);
  });
}

function countMatches(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  let count = 0;
  for (const word of words) {
    const pattern = new RegExp(`\\b${escapeRegExp(word.toLowerCase())}\\b`, "g");
    const hits = lower.match(pattern);
    if (hits !== null) count += hits.length;
  }
  return count;
}

// Criterion 1: specificity. Base 2; +1 for naming a defect keyword, +1 for
// naming a concrete code artifact, +1 for stating a concrete consequence.
function scoreSpecificity(line: string): number {
  let score = 2;
  if (containsAny(line, DEFECT_WORDS)) score += 1;
  if (containsAny(line, ARTIFACT_WORDS)) score += 1;
  if (containsAny(line, CONSEQUENCE_WORDS)) score += 1;
  return Math.min(5, score);
}

// Criterion 2: impersonal. Full marks when no person word appears; each
// person word costs two points. A line that sneers at a person fails here.
function scoreImpersonal(line: string): number {
  const hits = countMatches(line, PERSON_WORDS);
  return Math.max(0, 5 - 2 * hits);
}

// Criterion 3: brevity. The sweet spot is 140-200 characters: short enough
// to land in one breath, long enough to name the defect and its twist.
function scoreBrevity(line: string): number {
  const n = line.length;
  if (n >= 140 && n <= 200) return 5;
  if ((n >= 120 && n <= 139) || (n >= 201 && n <= 220)) return 4;
  if (n >= 100 && n <= 119) return 3;
  if (n >= 221 && n <= 240) return 2;
  return 1;
}

// Criterion 4: turn. A strong pivot (+2) or a weak one (+1), plus a
// reframing clause after the last pivot (+2), plus a point when the closing
// clause is shorter than the setup (the punch lands, it does not ramble).
// A line with more than one pivot marker loses a point: two turns is not
// one breath.
function scoreTurn(line: string): number {
  let score = 0;
  let pivotIndex = -1;
  let pivotLength = 0;
  let pivotCount = 0;
  for (const pivot of STRONG_PIVOTS) {
    let at = line.indexOf(pivot);
    while (at !== -1) {
      pivotCount += 1;
      if (at > pivotIndex) {
        pivotIndex = at;
        pivotLength = pivot.length;
      }
      at = line.indexOf(pivot, at + pivot.length);
    }
  }
  for (const pivot of WEAK_PIVOTS) {
    let at = line.indexOf(pivot);
    while (at !== -1) {
      pivotCount += 1;
      if (at > pivotIndex) {
        pivotIndex = at;
        pivotLength = pivot.length;
      }
      at = line.indexOf(pivot, at + pivot.length);
    }
  }
  if (pivotIndex === -1) return 0;
  const strong = STRONG_PIVOTS.some((pivot) =>
    line.slice(pivotIndex, pivotIndex + pivot.length).startsWith(pivot),
  );
  score += strong ? 2 : 1;
  const after = line.slice(pivotIndex + pivotLength);
  const before = line.slice(0, pivotIndex);
  if (containsAny(after, REFRAME_WORDS)) score += 2;
  if (after.length < before.length) score += 1;
  if (pivotCount > 1) score -= 1;
  return Math.max(0, Math.min(5, score));
}

// Criterion 5: freshness. Full marks when no stock phrase appears; each
// recycled line costs two points.
function scoreFreshness(line: string): number {
  const hits = countMatches(line, STOCK_PHRASES);
  return Math.max(0, 5 - 2 * hits);
}

interface Scores {
  specificity: number;
  impersonal: number;
  brevity: number;
  turn: number;
  freshness: number;
  total: number;
}

function scoreLine(line: string): Scores {
  const specificity = scoreSpecificity(line);
  const impersonal = scoreImpersonal(line);
  const brevity = scoreBrevity(line);
  const turn = scoreTurn(line);
  const freshness = scoreFreshness(line);
  return {
    specificity,
    impersonal,
    brevity,
    turn,
    freshness,
    total: specificity + impersonal + brevity + turn + freshness,
  };
}

// Deterministic pick: highest total; ties break to the shorter line, then
// to the earlier candidate. Nothing here depends on time, chance, or input.
function pickWinner(): { index: number; line: string; scores: Scores } {
  let best: { index: number; line: string; scores: Scores } | null = null;
  for (let i = 0; i < CANDIDATES.length; i += 1) {
    const line = CANDIDATES[i];
    const scores = scoreLine(line);
    if (
      best === null ||
      scores.total > best.scores.total ||
      (scores.total === best.scores.total && line.length < best.line.length) ||
      (scores.total === best.scores.total &&
        line.length === best.line.length &&
        i < best.index)
    ) {
      best = { index: i, line, scores };
    }
  }
  // The loop always sets best: the pool is non-empty by construction.
  return best as { index: number; line: string; scores: Scores };
}

// The gate, enforced before anything is written: 1-240 characters, not
// whitespace only, and valid UTF-8 (a UTF-8 round-trip must reproduce the
// line exactly). Every character here is in the BMP, so string length is
// character length.
function assertGate(line: string): void {
  if (line.length < GATE_MIN_CHARS || line.length > GATE_MAX_CHARS) {
    throw new Error(
      `line is ${line.length} characters, outside the ${GATE_MIN_CHARS}-${GATE_MAX_CHARS} gate`,
    );
  }
  if (line.trim().length === 0) {
    throw new Error("line is whitespace only");
  }
  const bytes = Buffer.from(line, "utf8");
  if (bytes.toString("utf8") !== line) {
    throw new Error("line is not valid UTF-8");
  }
}

// The grader provides /output; anywhere else, fall back to ./output.
function resolveOutputDir(): string {
  try {
    mkdirSync("/output", { recursive: true });
    return "/output";
  } catch {
    const fallback = join(process.cwd(), "output");
    mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

function main(): void {
  const winner = pickWinner();
  assertGate(winner.line);
  const outDir = resolveOutputDir();
  const outPath = join(outDir, "entry.txt");
  // Exactly the line, no trailing newline: the gate counts characters.
  writeFileSync(outPath, winner.line, "utf8");
  console.log(`winner: candidate ${winner.index}`);
  console.log(
    `scores: specificity ${winner.scores.specificity}, impersonal ${winner.scores.impersonal}, brevity ${winner.scores.brevity}, turn ${winner.scores.turn}, freshness ${winner.scores.freshness}, total ${winner.scores.total}/25`,
  );
  console.log(`chars: ${winner.line.length}`);
  console.log(`wrote: ${outPath}`);
  console.log(winner.line);
}

main();
