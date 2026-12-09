import { reportCode } from "@/lib/store";

/** POST { placeId, at } — flag a code as "didn't work". */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That's not JSON." }, { status: 400 });
  }
  const placeId = typeof body.placeId === "string" ? body.placeId : "";
  const at = typeof body.at === "string" ? body.at : "";
  if (!/^(node|way|relation)\/\d+$/.test(placeId) || !at) {
    return Response.json({ error: "Which code?" }, { status: 400 });
  }
  const data = await reportCode(placeId, at);
  if (!data) return Response.json({ error: "That code doesn't exist." }, { status: 404 });
  return Response.json(data);
}
