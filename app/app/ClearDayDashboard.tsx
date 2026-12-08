"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

type Task = {
  id: string;
  title: string;
  summary: string;
  sourceName: string;
  evidence: string;
  dueDate: string | null;
  dueLabel: string;
  urgency: "now" | "soon" | "later";
  category: "home" | "health" | "money" | "family" | "admin";
  nextAction: string;
  actionType: "pay" | "reply" | "calendar" | "form" | "call" | "review";
  draft: string;
  amount: string | null;
  needsReview: boolean;
  confidence: number;
  status: "open" | "completed";
  createdAt: string;
};

type TaskConflict = {
  id: string;
  message: string;
  taskIds: string[];
  sourceNames: string[];
};

type RiskDetails = {
  score: number;
  level: "low" | "medium" | "high" | "critical";
  reasons: string[];
};

type DashboardProps = {
  user: {
    name: string;
    email: string;
    image: string | null;
  };
  initialTasks: Task[];
  initialBriefing: string | null;
  initialMode: "live" | "demo" | null;
};

type IntakeDocument = {
  name: string;
  type: string;
  text?: string;
  data?: string;
};

const sampleDocuments: IntakeDocument[] = [
  {
    name: "Lease renewal letter.txt",
    type: "text/plain",
    text: "Riverside Homes: Your lease ends July 31, 2026. Please confirm whether you intend to renew for 12 months no later than July 20 at 5:00 PM. The renewed rent is ₹32,000 per month.",
  },
  {
    name: "Harbor Dental message.txt",
    type: "text/plain",
    text: "Reminder: Alex has a dental cleaning Tuesday, July 21, 2026 at 9:30 AM. Please arrive 15 minutes early with a photo ID.",
  },
  {
    name: "Harbor Dental intake form.txt",
    type: "text/plain",
    text: "Pre-visit intake form: Alex's dental cleaning is scheduled for Wednesday, July 22, 2026 at 9:30 AM. Bring the completed medical history page.",
  },
  {
    name: "Museum trip form.txt",
    type: "text/plain",
    text: "Return this form with guardian signature, emergency contact, allergy information, pickup permission, and ₹450 trip fee by Thursday, July 23.",
  },
];

const categoryLabels: Record<Task["category"], string> = {
  home: "Home",
  health: "Health",
  money: "Money",
  family: "Family",
  admin: "Admin",
};

const actionLabels: Record<Task["actionType"], string> = {
  pay: "Approve payment details",
  reply: "Approve & copy reply",
  calendar: "Approve event + reply",
  form: "Approve & copy checklist",
  call: "Approve & copy call notes",
  review: "Approve & copy review note",
};

const defaultBriefing = "Here’s what deserves your attention. The rest can wait.";

function localDateISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function dateHeading() {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || "there";
}

function weekFrom(tasks: Task[]) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: 5 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index);
    const key = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, 10);
    const count = tasks.filter(
      (task) => task.status === "open" && task.dueDate?.slice(0, 10) === key,
    ).length;
    return {
      day: new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(date),
      date: String(date.getDate()),
      count,
    };
  });
}

function daysUntil(value: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Math.round((due.getTime() - today.getTime()) / 86_400_000);
}

function currentUrgency(task: Task): Task["urgency"] {
  if (!task.dueDate) return task.urgency;
  const days = daysUntil(task.dueDate);
  if (days <= 2) return "now";
  if (days <= 14) return "soon";
  return "later";
}

function currentDueLabel(task: Task) {
  if (!task.dueDate) return task.dueLabel;
  const days = daysUntil(task.dueDate);
  if (days < 0) return `${Math.abs(days)}d overdue`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return new Intl.DateTimeFormat(undefined, {
    weekday: days < 7 ? "short" : undefined,
    month: "short",
    day: "numeric",
  }).format(new Date(`${task.dueDate.slice(0, 10)}T00:00:00`));
}

function readableTaskDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${value.slice(0, 10)}T00:00:00`));
}

function taskTopic(task: Task) {
  const copy = `${task.title} ${task.summary} ${task.sourceName}`.toLowerCase();
  if (/\b(?:dental|dentist|clinic|appointment|medical|doctor|hospital)\b/.test(copy)) return "health-appointment";
  if (/\b(?:rent|lease|renewal|landlord|tenant)\b/.test(copy)) return "home-lease";
  if (/\b(?:school|museum|trip|student|guardian|permission)\b/.test(copy)) return "family-school";
  if (/\b(?:bill|invoice|payment|balance|premium)\b/.test(copy)) return "money-payment";
  const words = copy.match(/[a-z]{4,}/g)?.filter((word) => !["review", "confirm", "complete", "reply", "about", "source", "document"].includes(word)) ?? [];
  return `${task.category}-${[...new Set(words)].slice(0, 3).sort().join("-")}`;
}

function detectTaskConflicts(tasks: Task[]): TaskConflict[] {
  const openTasks = tasks.filter((task) => task.status !== "completed");
  const conflicts: TaskConflict[] = [];

  for (let leftIndex = 0; leftIndex < openTasks.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < openTasks.length; rightIndex += 1) {
      const left = openTasks[leftIndex];
      const right = openTasks[rightIndex];
      if (taskTopic(left) !== taskTopic(right)) continue;

      const dateMismatch = Boolean(left.dueDate && right.dueDate && left.dueDate !== right.dueDate);
      const amountMismatch = Boolean(left.amount && right.amount && left.amount !== right.amount);
      if (!dateMismatch && !amountMismatch) continue;

      const differences = [
        dateMismatch && left.dueDate && right.dueDate
          ? `${left.sourceName} says ${readableTaskDate(left.dueDate)}, while ${right.sourceName} says ${readableTaskDate(right.dueDate)}`
          : null,
        amountMismatch ? `${left.sourceName} lists ${left.amount}, while ${right.sourceName} lists ${right.amount}` : null,
      ].filter(Boolean);

      conflicts.push({
        id: [left.id, right.id].sort().join("--"),
        message: `${differences.join(". ")}. Verify the original sources before acting.`,
        taskIds: [left.id, right.id],
        sourceNames: [left.sourceName, right.sourceName],
      });
    }
  }

  return conflicts;
}

function deadlineRisk(task: Task, conflicts: TaskConflict[]): RiskDetails {
  let score = 15;
  const reasons: string[] = [];
  const days = task.dueDate ? daysUntil(task.dueDate) : null;

  if (days === null) {
    score += 12;
    reasons.push("No confirmed calendar deadline");
  } else if (days < 0) {
    score += 48;
    reasons.push(`${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue`);
  } else if (days <= 2) {
    score += 40;
    reasons.push(days === 0 ? "Due today" : `Due in ${days} day${days === 1 ? "" : "s"}`);
  } else if (days <= 7) {
    score += 28;
    reasons.push("Due within one week");
  } else if (days <= 14) {
    score += 17;
    reasons.push("Due within two weeks");
  }

  if (task.needsReview) {
    score += 10;
    reasons.push("Requires human verification");
  }
  if (task.confidence < 0.75) {
    score += 10;
    reasons.push("Lower-confidence extraction");
  }
  if (conflicts.some((conflict) => conflict.taskIds.includes(task.id))) {
    score += 30;
    reasons.push("Conflicts with another source");
  }

  const normalized = Math.min(100, score);
  return {
    score: normalized,
    level: normalized >= 80 ? "critical" : normalized >= 60 ? "high" : normalized >= 35 ? "medium" : "low",
    reasons: reasons.length ? reasons : ["No immediate risk signals"],
  };
}

function readFile(file: File): Promise<IntakeDocument> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const isText = file.type.startsWith("text/") || /\.(md|txt|json|csv)$/i.test(file.name);
      resolve({
        name: file.name,
        type: file.type || "application/octet-stream",
        ...(isText ? { text: result } : { data: result }),
      });
    };
    if (file.type.startsWith("text/") || /\.(md|txt|json|csv)$/i.test(file.name)) {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  });
}

function downloadCalendar(task: Task) {
  const start = task.dueDate ? new Date(task.dueDate) : new Date();
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const clean = (value: string) => value.replace(/[;,]/g, " ").replace(/\n/g, "\\n");
  const calendar = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ClearDay//Life Admin//EN",
    "BEGIN:VEVENT",
    `UID:${task.id}@clearday`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${clean(task.title)}`,
    `DESCRIPTION:${clean(`${task.summary}\nSource: ${task.sourceName}`)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${task.id}.ics`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fall through for preview and non-secure browser contexts.
    }
  }

  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.readOnly = true;
  textArea.style.position = "fixed";
  textArea.style.opacity = "0";
  document.body.appendChild(textArea);
  textArea.select();
  const copied = document.execCommand("copy");
  textArea.remove();
  if (!copied) throw new Error("Copy is unavailable in this browser.");
}

export default function ClearDayDashboard({
  user,
  initialTasks,
  initialBriefing,
  initialMode,
}: DashboardProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [selectedId, setSelectedId] = useState(initialTasks[0]?.id ?? "");
  const [view, setView] = useState<"today" | "inbox" | "timeline" | "done">("today");
  const [showIntake, setShowIntake] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState(0);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [briefing, setBriefing] = useState(initialBriefing ?? defaultBriefing);
  const [analysisMode, setAnalysisMode] = useState<"workspace" | "live" | "demo">(
    initialMode ?? "workspace",
  );
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showIntake) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !analyzing) setShowIntake(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showIntake, analyzing]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(""), 3600);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const completedIds = useMemo(
    () => tasks.filter((task) => task.status === "completed").map((task) => task.id),
    [tasks],
  );
  const weekDays = useMemo(() => weekFrom(tasks), [tasks]);
  const conflicts = useMemo(() => detectTaskConflicts(tasks), [tasks]);

  const visibleTasks = useMemo(() => {
    if (view === "done") return tasks.filter((task) => completedIds.includes(task.id));
    if (view === "timeline") return [...tasks].sort((a, b) => (a.dueDate ?? "z").localeCompare(b.dueDate ?? "z"));
    if (view === "inbox") return tasks.filter((task) => !completedIds.includes(task.id));
    return tasks.filter((task) => currentUrgency(task) !== "later" && !completedIds.includes(task.id));
  }, [completedIds, tasks, view]);

  const selectedTask = tasks.find((task) => task.id === selectedId) ?? visibleTasks[0] ?? tasks[0];
  const openCount = tasks.length - completedIds.length;
  const urgentCount = tasks.filter((task) => currentUrgency(task) === "now" && !completedIds.includes(task.id)).length;

  const addFiles = (incoming: File[]) => {
    setError("");
    const allowed = incoming.filter((file) => file.size <= 8 * 1024 * 1024);
    if (allowed.length !== incoming.length) setError("Each file must be 8 MB or smaller.");
    const merged = [...files, ...allowed];
    if (merged.length > 5) setError("Add up to five files at a time.");
    const next = merged.slice(0, 5);
    const binaryBytes = next
      .filter((file) => !file.type.startsWith("text/") && !/\.(md|txt|json|csv)$/i.test(file.name))
      .reduce((total, file) => total + file.size, 0);
    if (binaryBytes > 12 * 1024 * 1024) {
      setError("PDF and image files may total at most 12 MB.");
      return;
    }
    setFiles(next);
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(event.target.files ?? []));
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    addFiles(Array.from(event.dataTransfer.files));
  };

  const runAnalysis = async (documents?: IntakeDocument[]) => {
    setError("");
    setAnalyzing(true);
    setAnalysisStage(0);
    const stageOne = window.setTimeout(() => setAnalysisStage(1), 550);
    const stageTwo = window.setTimeout(() => setAnalysisStage(2), 1100);
    const stageThree = window.setTimeout(() => setAnalysisStage(3), 1650);

    try {
      let intake = documents;
      if (!intake) {
        if (!files.length && !pastedText.trim()) throw new Error("Add a file or paste a message first.");
        intake = await Promise.all(files.map(readFile));
        if (pastedText.trim()) {
          intake.push({ name: "Pasted message", type: "text/plain", text: pastedText.trim() });
        }
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documents: intake,
          currentDate: localDateISO(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Analysis could not be completed.");
      if (!Array.isArray(result.tasks)) throw new Error("The plan response was incomplete. Please try again.");

      const resultConflicts = detectTaskConflicts(result.tasks);

      setTasks((current) => [...result.tasks, ...current]);
      setSelectedId(resultConflicts[0]?.taskIds[0] ?? result.tasks[0]?.id ?? "");
      setBriefing(typeof result.briefing === "string" && result.briefing.trim() ? result.briefing : defaultBriefing);
      setAnalysisMode(result.mode === "live" ? "live" : "demo");
      setAnalysisStage(3);
      await new Promise((resolve) => window.setTimeout(resolve, 420));
      setShowIntake(false);
      setFiles([]);
      setPastedText("");
      setView("today");
      setToast(
        result.tasks.length === 0
          ? "No source-backed actions found. Your plan is clear."
          : result.mode === "live"
            ? `Live AI found ${result.tasks.length} next actions${resultConflicts.length ? ` and ${resultConflicts.length} conflict` : ""}.`
            : `Demo analysis created ${result.tasks.length} next actions${resultConflicts.length ? ` and flagged ${resultConflicts.length} conflict` : ""}.`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      window.clearTimeout(stageOne);
      window.clearTimeout(stageTwo);
      window.clearTimeout(stageThree);
      setAnalyzing(false);
    }
  };

  const completeTask = async (task: Task) => {
    if (syncingId) return;
    const previous = task.status;
    const status = previous === "completed" ? "open" : "completed";
    setSyncingId(task.id);
    setTasks((current) =>
      current.map((item) => (item.id === task.id ? { ...item, status } : item)),
    );
    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save this change.");
      setToast(
        status === "open"
          ? "Task moved back to your plan."
          : "Done. One less thing carrying mental weight.",
      );
    } catch (caught) {
      setTasks((current) =>
        current.map((item) =>
          item.id === task.id ? { ...item, status: previous } : item,
        ),
      );
      setToast(caught instanceof Error ? caught.message : "Could not save this change.");
    } finally {
      setSyncingId(null);
    }
  };

  const signOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => { router.push("/"); router.refresh(); },
      },
    });
  };

  const removeTask = async (task: Task) => {
    if (!window.confirm(`Remove “${task.title}” from your saved plan?`)) return;
    setSyncingId(task.id);
    try {
      const response = await fetch(`/api/tasks/${encodeURIComponent(task.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not remove this task.");
      }
      setTasks((current) => current.filter((item) => item.id !== task.id));
      setSelectedId("");
      setToast("Removed from your private plan.");
    } catch (caught) {
      setToast(caught instanceof Error ? caught.message : "Could not remove this task.");
    } finally {
      setSyncingId(null);
    }
  };

  const handlePrimaryAction = async (task: Task) => {
    try {
      if (task.actionType === "calendar") {
        downloadCalendar(task);
        if (task.draft) await copyText(task.draft);
        setToast("Calendar event downloaded and reply copied. You choose what to add or send.");
        return;
      }
      if (task.draft) {
        await copyText(task.draft);
        setToast(`${actionLabels[task.actionType]} copied for your review.`);
        return;
      }
      setToast("Action opened for review.");
    } catch {
      setToast("The action is ready, but this browser blocked copying. Select the prepared text instead.");
    }
  };

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to your plan</a>
      <div className="app-shell">
        <header className="mobile-header">
          <a className="brand" href="#main-content" aria-label="ClearDay home">
            <span className="brand-mark" aria-hidden="true"><i /></span>
            <span>ClearDay</span>
          </a>
          <div className="mobile-actions">
            <button className="compact-add" type="button" onClick={() => setShowIntake(true)}>Add</button>
            <Link className="mobile-avatar" href="/account" aria-label="Open account settings">
              {firstName(user.name).slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>

        <aside className="sidebar" aria-label="Main navigation">
          <div>
            <a className="brand desktop-brand" href="#main-content" aria-label="ClearDay home">
              <span className="brand-mark" aria-hidden="true"><i /></span>
              <span>ClearDay</span>
            </a>
            <p className="sidebar-kicker">Life admin, made lighter.</p>
            <nav className="nav-list">
              <button className={view === "today" ? "nav-item active" : "nav-item"} onClick={() => setView("today")} type="button">
                <span>Today</span><span className="nav-count">{urgentCount}</span>
              </button>
              <button className={view === "inbox" ? "nav-item active" : "nav-item"} onClick={() => setView("inbox")} type="button">
                <span>All actions</span><span className="nav-count">{openCount}</span>
              </button>
              <button className={view === "timeline" ? "nav-item active" : "nav-item"} onClick={() => setView("timeline")} type="button">
                <span>Timeline</span><span className="nav-dash" aria-hidden="true" /></button>
              <button className={view === "done" ? "nav-item active" : "nav-item"} onClick={() => setView("done")} type="button">
                <span>Completed</span><span className="nav-count">{completedIds.length}</span>
              </button>
            </nav>
          </div>

          <div className="sidebar-bottom">
            <div className="account-card">
              <Link href="/account" className="account-link">
                <span className="account-avatar" aria-hidden="true">
                  {firstName(user.name).slice(0, 1).toUpperCase()}
                </span>
                <span><strong>{user.name}</strong><small>Private account · synced</small></span>
                <span aria-hidden="true">›</span>
              </Link>
              <button type="button" onClick={signOut}>Sign out</button>
            </div>
            <div className="privacy-note">
              <span className="privacy-dot" aria-hidden="true" />
              <div><strong>Approval-first</strong><p>Your plan is saved. Nothing is sent or paid without you.</p></div>
            </div>
            <button className="new-intake" type="button" onClick={() => setShowIntake(true)}>
              <span className="plus" aria-hidden="true" />
              Add life admin
            </button>
          </div>
        </aside>

        <main id="main-content" className="main-content">
          <section className="welcome-row" aria-labelledby="page-title">
            <div>
              <p className="eyebrow">{dateHeading()}</p>
              <h1 id="page-title">{greeting()}, {firstName(user.name)}.</h1>
              <p className="welcome-copy">{briefing}</p>
            </div>
            <div className={`model-status ${analysisMode}`}>
              <span aria-hidden="true" />
              {analysisMode === "live" ? "Saved · Live AI live" : analysisMode === "demo" ? "Saved · disclosed fallback" : "Private plan · synced"}
            </div>
          </section>

          {conflicts.length > 0 && (
            <section className="conflict-banner" aria-labelledby="conflict-heading">
              <span className="conflict-icon" aria-hidden="true">!</span>
              <div>
                <p className="eyebrow">Cross-source check</p>
                <h2 id="conflict-heading">{conflicts.length} {conflicts.length === 1 ? "detail doesn’t" : "details don’t"} agree.</h2>
                <p>{conflicts[0].message}</p>
              </div>
              <button type="button" onClick={() => setSelectedId(conflicts[0].taskIds[0])}>Review conflict <span aria-hidden="true">→</span></button>
            </section>
          )}

          <section className="relief-card" aria-label="Weekly progress">
            <div className="relief-copy">
              <p className="eyebrow light">Your week at a glance</p>
              <h2><span>{openCount}</span> loose ends.<br />One clear plan.</h2>
              <p>ClearDay found the deadlines, prepared the next steps, and kept every decision in your hands.</p>
              <button type="button" onClick={() => runAnalysis(sampleDocuments)} disabled={analyzing}>
                {analyzing ? "Reading sample pack…" : tasks.length ? "Add the sample pack" : "Start with the sample pack"}
                <span aria-hidden="true">↗</span>
              </button>
            </div>
            <div className="week-rail" aria-label="Upcoming workload by day">
              {weekDays.map(({ day, date, count }, index) => (
                <div className={index === 0 ? "day active" : "day"} key={`${day}-${date}`}>
                  <span>{day}</span><strong>{date}</strong><i className={count ? "has-task" : ""} aria-hidden="true" />
                  <small>{count ? `${count} ${count === 1 ? "thing" : "things"}` : "clear"}</small>
                </div>
              ))}
            </div>
            <div className="relief-orbit orbit-one" aria-hidden="true" />
            <div className="relief-orbit orbit-two" aria-hidden="true" />
          </section>

          <div className="workspace-grid">
            <section className="task-section" aria-labelledby="task-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">{view === "done" ? "A lighter load" : view === "timeline" ? "What comes next" : "Needs you"}</p>
                  <h2 id="task-heading">{view === "done" ? "Completed" : view === "timeline" ? "Your timeline" : "Next actions"}</h2>
                </div>
                <p>{visibleTasks.length} {visibleTasks.length === 1 ? "item" : "items"}</p>
              </div>

              <div className="task-list">
                {visibleTasks.length ? visibleTasks.map((task) => {
                  const isDone = completedIds.includes(task.id);
                  const isSelected = selectedTask?.id === task.id;
                  const urgency = currentUrgency(task);
                  const risk = deadlineRisk(task, conflicts);
                  return (
                    <article className={`task-card ${urgency} ${isSelected ? "selected" : ""} ${isDone ? "completed" : ""}`} key={task.id}>
                      <button className="task-select" type="button" onClick={() => setSelectedId(task.id)} aria-label={`Open ${task.title}`}>
                        <span className={`urgency-mark ${urgency}`} aria-label={`${urgency} priority`} />
                        <span className="task-copy">
                          <span className="task-meta"><span>{categoryLabels[task.category]}</span><span>{currentDueLabel(task)}</span><span className={`risk-pill ${risk.level}`}>Risk {risk.score}</span></span>
                          <strong>{task.title}</strong>
                          <small>{task.summary}</small>
                        </span>
                        <span className="task-arrow" aria-hidden="true">→</span>
                      </button>
                      <button className="complete-toggle" type="button" onClick={() => completeTask(task)} disabled={syncingId === task.id} aria-busy={syncingId === task.id} aria-label={isDone ? `Restore ${task.title}` : `Mark ${task.title} complete`}>
                        <span aria-hidden="true" />{syncingId === task.id ? "Saving…" : isDone ? "Done" : "Mark done"}
                      </button>
                    </article>
                  );
                }) : (
                  <div className="empty-state">
                    <span className="empty-check" aria-hidden="true" />
                    <h3>Nothing waiting here.</h3>
                    <p>Your plan is clear. Add a new message or document whenever life sends the next thing.</p>
                    <button type="button" onClick={() => setShowIntake(true)}>Add something</button>
                  </div>
                )}
              </div>
            </section>

            {selectedTask && (
              <aside className="detail-panel" aria-labelledby="detail-title">
                <div className="detail-topline">
                  <span className={`detail-category ${selectedTask.category}`}>{categoryLabels[selectedTask.category]}</span>
                  <span className="confidence">{Math.round(selectedTask.confidence * 100)}% extraction score</span>
                </div>
                <h2 id="detail-title">{selectedTask.title}</h2>
                <p className="detail-summary">{selectedTask.summary}</p>

                <div className="source-proof">
                  <div className="paper-corner" aria-hidden="true" />
                  <p className="source-label">From {selectedTask.sourceName}</p>
                  <blockquote>“{selectedTask.evidence}”</blockquote>
                  <span>Source evidence</span>
                </div>

                <dl className="detail-facts">
                  <div><dt>Due</dt><dd>{currentDueLabel(selectedTask)}</dd></div>
                  {selectedTask.amount && <div><dt>Amount</dt><dd>{selectedTask.amount}</dd></div>}
                  <div><dt>Risk</dt><dd><span className={`risk-score ${deadlineRisk(selectedTask, conflicts).level}`}>{deadlineRisk(selectedTask, conflicts).score}/100 · {deadlineRisk(selectedTask, conflicts).level}</span></dd></div>
                  <div><dt>Next step</dt><dd>{selectedTask.nextAction}</dd></div>
                </dl>

                {conflicts.find((conflict) => conflict.taskIds.includes(selectedTask.id)) && (
                  <div className="conflict-flag"><span aria-hidden="true">↔</span><p><strong>Sources disagree</strong>{conflicts.find((conflict) => conflict.taskIds.includes(selectedTask.id))?.message}</p></div>
                )}

                <div className="risk-explainer">
                  <p>Why this risk score</p>
                  <ul>{deadlineRisk(selectedTask, conflicts).reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
                </div>

                {selectedTask.needsReview && (
                  <div className="review-flag"><span aria-hidden="true">!</span><p><strong>Quick check needed</strong>This source has a detail you should confirm before acting.</p></div>
                )}

                <div className="draft-preview">
                  <p>{selectedTask.actionType === "form" ? "Prepared checklist" : selectedTask.actionType === "review" ? "Review note" : "Prepared for you"}</p>
                  <pre>{selectedTask.draft}</pre>
                </div>

                <div className="detail-actions">
                  <button className="primary-action" type="button" onClick={() => handlePrimaryAction(selectedTask)}>
                    {actionLabels[selectedTask.actionType]}<span aria-hidden="true">→</span>
                  </button>
                  <button className="secondary-action" type="button" onClick={() => completeTask(selectedTask)} disabled={syncingId === selectedTask.id}>
                    {syncingId === selectedTask.id ? "Saving…" : completedIds.includes(selectedTask.id) ? "Move back to plan" : "Mark complete"}
                  </button>
                </div>
                <button className="remove-action" type="button" onClick={() => removeTask(selectedTask)} disabled={syncingId === selectedTask.id}>Remove from saved plan</button>
                <p className="approval-caption"><span aria-hidden="true" /> ClearDay prepares. You approve.</p>
              </aside>
            )}
          </div>
        </main>
      </div>

      {showIntake && (
        <div className="modal-scrim" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !analyzing) setShowIntake(false);
        }}>
          <section className="intake-modal" role="dialog" aria-modal="true" aria-labelledby="intake-title">
            <button className="close-modal" type="button" onClick={() => setShowIntake(false)} disabled={analyzing} aria-label="Close intake">×</button>
            {!analyzing ? (
              <>
                <p className="eyebrow">New intake</p>
                <h2 id="intake-title">Drop the life admin.<br />Keep the peace of mind.</h2>
                <p className="modal-intro">Add a letter, bill, form, screenshot, or pasted message. ClearDay finds only the actions supported by the source.</p>

                <div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
                  <span className="drop-art" aria-hidden="true"><i /><b /></span>
                  <strong>Drop files here</strong>
                  <p>PDF, image, or text · max 5 · 12 MB binary total</p>
                  <button type="button" onClick={() => fileInput.current?.click()}>Choose files</button>
                  <input ref={fileInput} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json" onChange={onFileChange} tabIndex={-1} aria-hidden="true" />
                </div>

                {files.length > 0 && (
                  <ul className="file-list" aria-label="Files ready for analysis">
                    {files.map((file, index) => (
                      <li key={`${file.name}-${index}`}><span>{file.name}</span><button type="button" onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} aria-label={`Remove ${file.name}`}>Remove</button></li>
                    ))}
                  </ul>
                )}

                <div className="or-divider"><span>or paste a message</span></div>
                <label className="message-field">
                  <span>Message text</span>
                  <textarea value={pastedText} onChange={(event) => setPastedText(event.target.value)} placeholder="Paste the email, SMS, or note here…" rows={4} />
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <div className="modal-actions">
                  <button className="sample-link" type="button" onClick={() => runAnalysis(sampleDocuments)}>Use sample pack</button>
                  <button className="analyze-button" type="button" onClick={() => runAnalysis()} disabled={!files.length && !pastedText.trim()}>Make my plan <span aria-hidden="true">→</span></button>
                </div>
                <p className="modal-privacy"><span aria-hidden="true" /> Source files are not retained. The evidence-backed tasks they create are saved to your private plan.</p>
              </>
            ) : (
              <div className="analysis-state" aria-live="polite">
                <div className="analysis-orbit" aria-hidden="true"><span /><i /></div>
                <p className="eyebrow">Live AI is organizing</p>
                <h2 id="intake-title">Turning paperwork<br />into a plan.</h2>
                <div className="analysis-steps">
                  {["Reading every source", "Checking dates and conflicts", "Scoring deadline risk", "Preparing approval-ready actions"].map((label, index) => (
                    <div className={analysisStage >= index ? "analysis-step complete" : "analysis-step"} key={label}>
                      <span aria-hidden="true" />{label}
                    </div>
                  ))}
                </div>
                {error && <p className="form-error" role="alert">{error}</p>}
              </div>
            )}
          </section>
        </div>
      )}

      <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">
        <span aria-hidden="true" />{toast}
      </div>
    </>
  );
}
