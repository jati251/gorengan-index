import { getRadar } from "@/lib/server/radar";

export async function GET() {
  try {
    return Response.json(await getRadar(), {
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" },
    });
  } catch {
    return Response.json({ error: "Radar data unavailable; retry shortly." }, { status: 502 });
  }
}
