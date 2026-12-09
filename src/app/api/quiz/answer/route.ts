import { gradeAnswer } from "@/lib/store";

/** POST { playerId, name, placeId, guess } — graded on the server, recorded on the leaderboard. */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That's not JSON." }, { status: 400 });
  }
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const playerId = s(body.playerId, 64);
  const name = s(body.name, 24) || "ANONYMOUS CLOWN";
  const placeId = s(body.placeId, 40);
  const guess = s(body.guess, 40);

  if (!/^[a-zA-Z0-9-]{8,64}$/.test(playerId)) return Response.json({ error: "Who are you?" }, { status: 400 });
  if (!/^(node|way|relation)\/\d+$/.test(placeId)) return Response.json({ error: "Which bathroom?" }, { status: 400 });
  if (!guess) return Response.json({ error: "Guess something." }, { status: 400 });

  const result = await gradeAnswer(playerId, name, placeId, guess);
  if (!result) return Response.json({ error: "That bathroom doesn't exist." }, { status: 404 });
  return Response.json(result);
}
