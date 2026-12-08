import { isSameOrigin, json } from "@/lib/http";
import { getRequestSession } from "@/lib/session";
import { intakeSchema, makePlan } from "@/lib/planner";
import { recentRuns, savePlan } from "@/db/plans";
export const runtime = "nodejs";
export async function POST(request: Request) {
 if (!isSameOrigin(request)) return json({ error: "Cross-site request blocked." }, 403);
 const session = await getRequestSession(request);
 if (!session) return json({ error: "Sign in to make a plan." }, 401);
 if (recentRuns(session.user.id) >= 8) return json({ error: "Please wait a minute before another analysis." }, 429);
 let body: unknown;
 try {
   const reader = request.body?.getReader();
   if (!reader) return json({error:"Send a JSON request."},400);
   const chunks: Uint8Array[] = []; let total = 0;
   while(true) { const {done,value} = await reader.read(); if(done) break; total += value.length; if(total > 18 * 1024 * 1024) { await reader.cancel(); return json({error:"Request is too large."},413); } chunks.push(value); }
   body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
 } catch { return json({ error: "Send valid JSON." }, 400); }
 const parsed = intakeSchema.safeParse(body);
 if (!parsed.success) return json({ error: "Check source names, supported file types, dates, and file limits." }, 400);
 try {
   const plan = await makePlan(parsed.data, session.user.id);
   savePlan(session.user.id, plan);
   return json(plan);
 } catch { return json({ error: "Analysis unavailable. PDFs/images need live AI; try pasted text or the sample pack." }, 422); }
}
