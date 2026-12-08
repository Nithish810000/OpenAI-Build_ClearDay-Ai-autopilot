import { randomUUID } from "node:crypto";
import { database } from "@/db";
import type { Plan, Task } from "@/lib/planner";
export function savePlan(userId: string, plan: Plan) {
 const id = randomUUID(), created = new Date().toISOString();
 database.exec("BEGIN IMMEDIATE");
 try {
  database.prepare("INSERT INTO analysis_runs VALUES (?,?,?,?,?)").run(id,userId,plan.briefing,plan.mode,created);
  const insert = database.prepare("INSERT INTO tasks VALUES (?,?,?,?,?,?)");
  for (const task of plan.tasks) insert.run(task.id,userId,id,JSON.stringify(task),task.status,task.createdAt);
  database.exec("COMMIT");
 } catch(error) { database.exec("ROLLBACK"); throw error; }
}
export function recentRuns(userId: string) {
 return (database.prepare("SELECT COUNT(*) AS n FROM analysis_runs WHERE user_id=? AND created_at>?").get(userId, new Date(Date.now()-60000).toISOString()) as { n: number }).n;
}
export function getDashboardData(userId: string) {
 const rows = database.prepare("SELECT payload,status FROM tasks WHERE user_id=? ORDER BY created_at DESC,id").all(userId) as {payload:string;status:Task["status"]}[];
 const last = database.prepare("SELECT briefing,mode FROM analysis_runs WHERE user_id=? ORDER BY created_at DESC LIMIT 1").get(userId) as {briefing:string;mode:Plan["mode"]}|undefined;
 return { tasks: rows.map(row => ({ ...JSON.parse(row.payload) as Task, status: row.status })), briefing: last?.briefing || null, mode: last?.mode || null };
}
export function setTaskStatus(userId:string,id:string,status:Task["status"]) {
 const result = database.prepare("UPDATE tasks SET status=? WHERE id=? AND user_id=?").run(status,id,userId);
 if (!result.changes) return null;
 return getDashboardData(userId).tasks.find(task => task.id === id)!;
}
export function deleteTask(userId:string,id:string) {
 return database.prepare("DELETE FROM tasks WHERE id=? AND user_id=?").run(id,userId).changes > 0;
}
