import ClearDayDashboard from "./ClearDayDashboard";
import { getDashboardData } from "@/db/plans";
import { requirePageSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requirePageSession();
  const data = await getDashboardData(session.user.id);

  return (
    <ClearDayDashboard
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image ?? null,
      }}
      initialTasks={data.tasks}
      initialBriefing={data.briefing}
      initialMode={data.mode}
    />
  );
}
