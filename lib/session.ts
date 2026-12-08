import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
export const getRequestSession = (request: Request) => auth.api.getSession({ headers: request.headers });
export async function requirePageSession() {
 const session = await auth.api.getSession({ headers: await headers() });
 if (!session) redirect("/sign-in");
 return session;
}
