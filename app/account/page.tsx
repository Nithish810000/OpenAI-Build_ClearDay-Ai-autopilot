import Link from "next/link";
import { requirePageSession } from "@/lib/session";
export const dynamic = "force-dynamic";
export default async function AccountPage() {
 const { user } = await requirePageSession();
 return <main className="landing"><Link href="/app">← Back to your plan</Link><h1>Your account</h1><p>{user.name}</p><p>{user.email}</p><h2>Your saved information</h2><p>Tasks, evidence excerpts, and drafts are stored for your account. Original source files are not retained. Remove a task from the plan to delete its saved content.</p><p>Profile editing, password recovery, and account deletion are not available in this portfolio release.</p></main>;
}
