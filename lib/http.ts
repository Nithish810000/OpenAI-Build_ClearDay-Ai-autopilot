export function json(data: unknown, status = 200) { return Response.json(data, { status, headers: { "Cache-Control": "no-store" } }); }
export function isSameOrigin(request: Request) {
  const expected = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  return request.headers.get("origin") === new URL(expected).origin;
}
