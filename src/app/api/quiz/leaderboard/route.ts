import { readLeaderboard } from "@/lib/store";
import { MIN_ATTEMPTS } from "@/lib/types";

/** Top players by accuracy (min MIN_ATTEMPTS answers), ties broken by total correct. */
export async function GET() {
  const board = await readLeaderboard();
  const rows = Object.entries(board.players)
    .map(([id, p]) => ({
      id,
      name: p.name,
      attempts: p.attempts,
      correct: p.correct,
      bestStreak: p.bestStreak,
      accuracy: p.attempts ? p.correct / p.attempts : 0,
    }))
    .filter((r) => r.attempts >= MIN_ATTEMPTS)
    .sort((a, b) => b.accuracy - a.accuracy || b.correct - a.correct)
    .slice(0, 25);
  return Response.json({ rows, minAttempts: MIN_ATTEMPTS }, { headers: { "Cache-Control": "no-store" } });
}
