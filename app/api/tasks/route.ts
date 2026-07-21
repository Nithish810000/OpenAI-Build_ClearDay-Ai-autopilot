import { getDashboardData } from "@/db/plans";
import { json } from "@/lib/http";
import { getRequestSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getRequestSession(request);
  if (!session) return json({ error: "Sign in to view your plan." }, 401);

  try {
    return json(await getDashboardData(session.user.id));
  } catch {
    return json({ error: "Your saved plan is temporarily unavailable." }, 503);
  }
}
