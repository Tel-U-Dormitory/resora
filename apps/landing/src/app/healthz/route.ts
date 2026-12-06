// Liveness only. Never read CMS, database, media, sessions or credentials here.
export function GET() {
  return Response.json({ status: "ok", service: "landing" }, { headers: { "Cache-Control": "no-store" } });
}
