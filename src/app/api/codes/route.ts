import { addCode, readCodes } from "@/lib/store";
import { MPLS_BOUNDS, type Submission } from "@/lib/types";

export async function GET() {
  const data = await readCodes();
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That's not JSON, clown." }, { status: 400 });
  }

  // No legitimacy checks: any code goes. Only shape/size limits so
  // one person can't paste a novel into the file.
  const sub: Submission = {
    placeId: str(body.placeId, 40),
    name: str(body.name, 120) || "Mystery Building",
    address: str(body.address, 200) || undefined,
    lat: Number(body.lat),
    lng: Number(body.lng),
    kind: body.kind === "open" ? "open" : "code",
    code: body.kind === "open" ? "OPEN" : str(body.code, 40),
    note: str(body.note, 140) || undefined,
  };

  if (!/^(node|way|relation)\/\d+$/.test(sub.placeId)) {
    return Response.json({ error: "Pick a building on the map first." }, { status: 400 });
  }
  if (!sub.code) {
    return Response.json({ error: "The code can't be empty. Even chaos has limits." }, { status: 400 });
  }
  const b = MPLS_BOUNDS;
  if (!(sub.lat >= b.south && sub.lat <= b.north && sub.lng >= b.west && sub.lng <= b.east)) {
    return Response.json({ error: "Minneapolis only (for now)." }, { status: 400 });
  }

  const data = await addCode(sub);
  return Response.json(data, { status: 201 });
}
