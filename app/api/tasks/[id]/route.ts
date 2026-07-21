import { deleteTask, setTaskStatus } from "@/db/plans";
import { isSameOrigin, json } from "@/lib/http";
import { getRequestSession } from "@/lib/session";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return json({ error: "Cross-site request blocked." }, 403);
  const session = await getRequestSession(request);
  if (!session) return json({ error: "Sign in to update your plan." }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Send a valid JSON request body." }, 400);
  }

  const status =
    typeof body === "object" && body !== null && "status" in body
      ? (body as { status?: unknown }).status
      : null;
  if (status !== "open" && status !== "completed") {
    return json({ error: "Status must be open or completed." }, 400);
  }

  const { id } = await context.params;
  const task = await setTaskStatus(session.user.id, id, status);
  return task ? json({ task }) : json({ error: "Task not found." }, 404);
}

export async function DELETE(request: Request, context: RouteContext) {
  if (!isSameOrigin(request)) return json({ error: "Cross-site request blocked." }, 403);
  const session = await getRequestSession(request);
  if (!session) return json({ error: "Sign in to update your plan." }, 401);

  const { id } = await context.params;
  const deleted = await deleteTask(session.user.id, id);
  return deleted ? new Response(null, { status: 204 }) : json({ error: "Task not found." }, 404);
}
