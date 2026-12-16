"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Flame,
  FolderKanban,
  History,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { formatDateTimeId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type {
  ActivityLogItem,
  CalendarTaskEvent,
  CollaborationItem,
  Project,
  RecapData,
} from "@/lib/types";

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toLocalDateKey(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso.length >= 10 ? iso.slice(0, 10) : null;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildHeatmapWeeks(dailyContributions: Record<string, number>) {
  const today = new Date();
  const totalDays = 26 * 7;
  const start = new Date(today);
  start.setDate(today.getDate() - totalDays + 1);
  const dayOfWeek = start.getDay();
  start.setDate(start.getDate() - dayOfWeek);

  const weeks: { date: string; count: number }[][] = [];
  const current = new Date(start);
  while (current <= today) {
    const week: { date: string; count: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const iso = toLocalDateKey(current.toISOString()) || current.toISOString().slice(0, 10);
      week.push({
        date: iso,
        count: dailyContributions[iso] || 0,
      });
      current.setDate(current.getDate() + 1);
    }
    weeks.push(week);
  }
  return weeks;
}

function buildMonthCalendarCells(year: number, month: number) {
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: {
    dateKey: string;
    dayNumber: number;
    inCurrentMonth: boolean;
  }[] = [];

  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, month, 1 - startOffset + i);
    const y = cellDate.getFullYear();
    const m = String(cellDate.getMonth() + 1).padStart(2, "0");
    const d = String(cellDate.getDate()).padStart(2, "0");
    cells.push({
      dateKey: `${y}-${m}-${d}`,
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === month,
    });
  }
  return cells;
}

function TasksPageContent() {
  const searchParams = useSearchParams();
  const initialProjectId = searchParams.get("projectId") || "";
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [tab, setTab] = useState<"active" | "history" | "recap">("active");
  const [tasks, setTasks] = useState<CalendarTaskEvent[]>([]);
  const [historyTasks, setHistoryTasks] = useState<CalendarTaskEvent[]>([]);
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [logProjectFilter, setLogProjectFilter] = useState<string>("all");

  // Calendar state in Recap & Activity Log
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [calTypeFilter, setCalTypeFilter] = useState<"all" | "sprint" | "project">("all");
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => toLocalDateKey(new Date().toISOString()) || "");

  // Detail overlay state when clicking a running task / project deadline
  const [detailEvent, setDetailEvent] = useState<CalendarTaskEvent | null>(null);

  // Modal state for creating / editing a task
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<CalendarTaskEvent | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formSprint, setFormSprint] = useState("Sprint 1");
  const [formProjectId, setFormProjectId] = useState(initialProjectId);
  const [formDeadline, setFormDeadline] = useState("");
  const [formReminder, setFormReminder] = useState("");
  const [formProgress, setFormProgress] = useState(0);
  const [formNotes, setFormNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [cal, hist, rec, logs, dash] = await Promise.all([
        apiFetch<CalendarTaskEvent[]>("/api/v1/calendar"),
        apiFetch<CalendarTaskEvent[]>("/api/v1/calendar/history"),
        apiFetch<RecapData>("/api/v1/activity-logs/recap"),
        apiFetch<ActivityLogItem[]>("/api/v1/activity-logs"),
        apiFetch<{ ownedProjects: Project[]; requestCollab: CollaborationItem[] }>("/api/v1/collaboration/dashboard"),
      ]);
      setTasks(cal || []);
      setHistoryTasks(hist || []);
      setRecap(rec || null);
      setActivityLogs(logs || []);

      const accessible: Project[] = [...(dash?.ownedProjects || [])];
      const seen = new Set(accessible.map((p) => p.id));
      for (const c of dash?.requestCollab || []) {
        if (c.status.toUpperCase() === "ACCEPTED" && c.project && !seen.has(c.project.id)) {
          accessible.push(c.project);
          seen.add(c.project.id);
        }
      }
      setProjects(accessible);
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat tugas dan recap");
    } finally {
      setLoading(false);
    }
  }, [user, showError]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateModal = () => {
    setEditingTask(null);
    setFormTitle("");
    setFormDesc("");
    setFormSprint("Sprint 1");
    setFormProjectId(initialProjectId || (projects[0]?.id ? String(projects[0].id) : ""));
    const tomorrow = new Date(Date.now() + 86400000);
    setFormDeadline(new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
    setFormReminder("");
    setFormProgress(0);
    setFormNotes("");
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarTaskEvent) => {
    setDetailEvent(null);
    setEditingTask(ev);
    setFormTitle(ev.title);
    setFormDesc(ev.description || "");
    setFormSprint(ev.sprint || "Sprint 1");
    setFormProjectId(ev.projectId ? String(ev.projectId) : "");
    if (ev.deadline) {
      const d = new Date(ev.deadline);
      setFormDeadline(
        Number.isNaN(d.getTime())
          ? ""
          : new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
      );
    } else {
      setFormDeadline("");
    }
    setFormReminder("");
    setFormProgress(ev.progress || 0);
    setFormNotes(ev.notes || "");
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDeadline) {
      showError("Judul tugas dan tenggat waktu wajib diisi");
      return;
    }

    setSaving(true);
    try {
      if (editingTask) {
        await apiFetch(`/api/v1/calendar/${editingTask.eventId}`, {
          method: "PATCH",
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDesc.trim(),
            sprint: formSprint.trim() || "Sprint 1",
            deadline: new Date(formDeadline).toISOString(),
            progress: formProgress,
            notes: formNotes.trim(),
          }),
        });
        showSuccess("Tugas berhasil diperbarui!");
      } else {
        await apiFetch("/api/v1/calendar", {
          method: "POST",
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDesc.trim(),
            sprint: formSprint.trim() || "Sprint 1",
            projectId: formProjectId ? Number(formProjectId) : null,
            deadline: new Date(formDeadline).toISOString(),
            reminderSettings: formReminder ? new Date(formReminder).toISOString() : null,
            progress: formProgress,
            notes: formNotes.trim(),
          }),
        });
        showSuccess("Jadwal tugas berhasil dibuat!");
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menyimpan tugas");
    } finally {
      setSaving(false);
    }
  };

  const handleMarkDone = async (ev: CalendarTaskEvent) => {
    try {
      await apiFetch("/api/v1/calendar/done", {
        method: "PATCH",
        body: JSON.stringify(
          ev.isProjectDeadline ? { projectId: ev.projectId } : { eventId: ev.eventId }
        ),
      });
      showSuccess("Tugas ditandai selesai!");
      setDetailEvent(null);
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menyelesaikan tugas");
    }
  };

  const handleDeleteTask = async (eventId: number) => {
    try {
      await apiFetch(`/api/v1/calendar/${eventId}`, { method: "DELETE" });
      showSuccess("Tugas berhasil dihapus.");
      setDetailEvent(null);
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menghapus tugas");
    }
  };

  const filteredActiveTasks = useMemo(() => {
    if (monthFilter === "all") return tasks;
    return tasks.filter((t) => (t.deadline || "").startsWith(monthFilter));
  }, [tasks, monthFilter]);

  const availableMonths = useMemo(() => {
    const months = new Set<string>();
    tasks.forEach((t) => {
      if (t.deadline && t.deadline.length >= 7) {
        months.add(t.deadline.slice(0, 7));
      }
    });
    return Array.from(months).sort();
  }, [tasks]);

  const filteredLogs = useMemo(() => {
    if (logProjectFilter === "all") return activityLogs;
    return activityLogs.filter((l) => String(l.projectId) === logProjectFilter);
  }, [activityLogs, logProjectFilter]);

  const heatmapWeeks = useMemo(
    () => buildHeatmapWeeks(recap?.dailyContributions || {}),
    [recap]
  );

  // Calendar events grouped by date key
  const allCalendarEvents = useMemo(() => {
    const combined = [...tasks, ...historyTasks];
    if (calTypeFilter === "sprint") return combined.filter((e) => !e.isProjectDeadline);
    if (calTypeFilter === "project") return combined.filter((e) => e.isProjectDeadline);
    return combined;
  }, [tasks, historyTasks, calTypeFilter]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarTaskEvent[]> = {};
    for (const ev of allCalendarEvents) {
      const key = toLocalDateKey(ev.deadline);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    }
    return map;
  }, [allCalendarEvents]);

  const calendarCells = useMemo(
    () => buildMonthCalendarCells(calMonth.getFullYear(), calMonth.getMonth()),
    [calMonth]
  );

  const todayKey = toLocalDateKey(new Date().toISOString()) || "";
  const selectedDayEvents = eventsByDate[selectedDateKey] || [];
  const calMonthLabel = calMonth.toLocaleDateString("id-ID", { month: "long", year: "numeric" });

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <CalendarCheck2 className="w-12 h-12 text-[#F7941D] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Tugas, Kalender & Recap Kontribusi</h1>
          <p className="text-sm text-gray-500 mt-1 mb-5">
            Masuk terlebih dahulu untuk mengelola jadwal sprint, tugas proyek, dan memantau aktivitas tim Anda.
          </p>
          <Link href="/login" className="px-6 py-2.5 rounded-xl bg-[#F5C344] text-gray-900 font-bold text-sm">
            Masuk Sekarang
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Tugas, Kalender & Recap</h1>
            <p className="text-sm text-gray-500">
              Kelola jadwal sprint, pantau tenggat proyek, dan lihat rekam jejak kontribusi Anda.
            </p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Tugas
          </button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
            <p className="text-xs font-medium text-gray-500">Tugas Aktif</p>
            <p className="text-2xl font-extrabold text-gray-900 mt-1">{tasks.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
            <p className="text-xs font-medium text-gray-500">Proyek Aktif</p>
            <p className="text-2xl font-extrabold text-[#F7941D] mt-1">{recap?.activeProjectsCount ?? 0}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
            <p className="text-xs font-medium text-gray-500">Tugas Selesai</p>
            <p className="text-2xl font-extrabold text-emerald-600 mt-1">{historyTasks.length}</p>
          </div>
          <div className="bg-white rounded-2xl border border-gray-200/80 p-4">
            <p className="text-xs font-medium text-gray-500">Total Kontribusi (1 Thn)</p>
            <p className="text-2xl font-extrabold text-gray-900 mt-1 inline-flex items-center gap-1.5">
              {recap?.totalContributions ?? 0}
              <Flame className="w-5 h-5 text-[#F7941D]" />
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "active", label: `Tugas Aktif (${tasks.length})`, icon: CalendarCheck2 },
              { id: "history", label: `Riwayat Selesai (${historyTasks.length})`, icon: History },
              { id: "recap", label: "Recap & Activity Log", icon: Activity },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    active ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200" : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {tab === "active" && availableMonths.length > 0 && (
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700 focus:outline-none"
            >
              <option value="all">Semua Bulan</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  Bulan {ym}
                </option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 bg-white rounded-2xl border border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : tab === "active" ? (
          filteredActiveTasks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
              <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="font-bold text-gray-800">Belum ada tugas atau deadline aktif</p>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                Tambahkan jadwal sprint baru untuk melacak progres pekerjaan tim Anda.
              </p>
              <button
                onClick={openCreateModal}
                className="px-5 py-2.5 rounded-xl bg-[#F7941D] text-white text-xs font-bold"
              >
                + Tambah Tugas Pertama
              </button>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredActiveTasks.map((ev) => (
                <div
                  key={ev.eventId}
                  onClick={() => setDetailEvent(ev)}
                  className="bg-white rounded-2xl border border-gray-200/80 p-5 flex flex-col justify-between gap-4 hover:border-[#F7941D]/60 hover:shadow-sm transition-all cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            ev.isProjectDeadline
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-[#FFF1E0] text-[#D97706] border-orange-200"
                          }`}
                        >
                          {ev.sprint || "Sprint 1"}
                        </span>
                        {ev.projectTitle && (
                          <Link
                            href={`/projects/${ev.projectId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-[#F7941D]"
                          >
                            <FolderKanban className="w-3 h-3" />
                            {ev.projectTitle}
                          </Link>
                        )}
                      </div>
                      {!ev.isProjectDeadline && (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => openEditModal(ev)}
                            title="Edit tugas"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-[#F7941D] hover:bg-orange-50"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(ev.eventId)}
                            title="Hapus tugas"
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-gray-900">{ev.title}</h3>
                    {ev.description && (
                      <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-relaxed">{ev.description}</p>
                    )}

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-gray-500 font-medium">Progres</span>
                        <span className="font-bold text-[#F7941D]">{ev.progress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          style={{ width: `${Math.min(100, Math.max(0, ev.progress))}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-[#F7941D] to-[#F5C344] transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
                      <Clock className="w-3.5 h-3.5 text-gray-400" />
                      {formatDateTimeId(ev.deadline)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkDone(ev);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tandai Selesai
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "history" ? (
          historyTasks.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
              <History className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="font-bold text-gray-800">Belum ada tugas yang selesai</p>
              <p className="text-xs text-gray-500 mt-1">Tugas yang Anda selesaikan akan tersimpan di sini.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {historyTasks.map((ev) => (
                <div
                  key={ev.eventId}
                  onClick={() => setDetailEvent(ev)}
                  className="bg-white rounded-2xl border border-gray-200/80 hover:border-[#F7941D]/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-gray-900">{ev.title}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          100% Selesai
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {ev.projectTitle ? `${ev.projectTitle} • ` : ""}
                        {ev.sprint} • Tenggat {formatDateTimeId(ev.deadline)}
                      </p>
                    </div>
                  </div>
                  {!ev.isProjectDeadline && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTask(ev.eventId);
                      }}
                      className="self-end sm:self-center text-xs text-gray-400 hover:text-red-500 p-2 rounded-lg hover:bg-red-50"
                      title="Hapus dari riwayat"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-6">
            {/* Kalender Tugas Sprint & Deadline Proyek */}
            <div className="bg-white rounded-3xl border border-gray-200/80 p-5 sm:p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-base font-bold text-gray-900 inline-flex items-center gap-2">
                    <Calendar className="w-4.5 h-4.5 text-[#F7941D]" />
                    Kalender Tugas Sprint & Deadline Proyek
                  </h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Klik tugas atau deadline pada tanggal tertentu untuk melihat detail progres yang sedang berjalan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 text-xs font-semibold">
                    {[
                      { id: "all", label: "Semua" },
                      { id: "sprint", label: "Tugas Sprint" },
                      { id: "project", label: "Deadline Project" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCalTypeFilter(f.id as typeof calTypeFilter)}
                        className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                          calTypeFilter === f.id
                            ? "bg-white text-[#D97706] shadow-2xs"
                            : "text-gray-600 hover:text-gray-900"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-2 py-1">
                    <button
                      type="button"
                      onClick={() => setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 cursor-pointer"
                      aria-label="Bulan sebelumnya"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold text-gray-900 min-w-[120px] text-center capitalize">
                      {calMonthLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCalMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 cursor-pointer"
                      aria-label="Bulan berikutnya"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const now = new Date();
                      setCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                      setSelectedDateKey(todayKey);
                    }}
                    className="px-3 py-2 rounded-xl border border-gray-200 hover:border-[#F7941D] text-xs font-bold text-gray-700 cursor-pointer"
                  >
                    Hari Ini
                  </button>
                </div>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-gray-600 mb-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F7941D]" />
                  Tugas Sprint Aktif
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F5C344]" />
                  Deadline Project Aktif
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Selesai
                </span>
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 border border-gray-200/80 rounded-2xl overflow-hidden">
                {DAY_NAMES.map((day) => (
                  <div
                    key={day}
                    className="bg-gray-50/80 py-2 text-center text-[11px] font-bold text-gray-500 border-b border-gray-200/80"
                  >
                    {day}
                  </div>
                ))}

                {calendarCells.map((cell) => {
                  const dayEvents = eventsByDate[cell.dateKey] || [];
                  const isToday = cell.dateKey === todayKey;
                  const isSelected = cell.dateKey === selectedDateKey;

                  return (
                    <div
                      key={cell.dateKey}
                      onClick={() => setSelectedDateKey(cell.dateKey)}
                      className={`min-h-[86px] sm:min-h-[104px] p-1.5 sm:p-2 border-b border-r border-gray-100 transition-colors cursor-pointer flex flex-col gap-1 ${
                        !cell.inCurrentMonth ? "bg-gray-50/50 text-gray-400" : "bg-white"
                      } ${isSelected ? "ring-2 ring-inset ring-[#F7941D]/70 bg-[#FFFBF5]/60" : "hover:bg-gray-50/70"}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`w-6 h-6 rounded-full text-[11px] font-bold flex items-center justify-center ${
                            isToday
                              ? "bg-[#F7941D] text-white"
                              : cell.inCurrentMonth
                              ? "text-gray-800"
                              : "text-gray-400"
                          }`}
                        >
                          {cell.dayNumber}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-bold text-gray-400 sm:hidden">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 overflow-hidden">
                        {dayEvents.slice(0, 2).map((ev) => {
                          const pillClass = ev.isDone
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : ev.isProjectDeadline
                            ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                            : "bg-[#FFF1E0] text-[#D97706] border-orange-200 hover:bg-orange-100";

                          return (
                            <button
                              key={`${cell.dateKey}-${ev.eventId}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDateKey(cell.dateKey);
                                setDetailEvent(ev);
                              }}
                              title={`${ev.title} (${ev.sprint})`}
                              className={`w-full text-left px-1.5 py-0.5 rounded-md border text-[10px] font-semibold truncate transition-colors cursor-pointer ${pillClass}`}
                            >
                              {ev.isProjectDeadline ? "📌 " : "• "}
                              {ev.title}
                            </button>
                          );
                        })}
                        {dayEvents.length > 2 && (
                          <p className="text-[10px] font-bold text-[#F7941D] px-1">
                            +{dayEvents.length - 2} lainnya
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Date Agenda Drawer/Panel */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <div className="flex items-center justify-between mb-2.5">
                  <p className="text-xs font-bold text-gray-800">
                    Agenda Tanggal {selectedDateKey} ({selectedDayEvents.length})
                  </p>
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="text-xs font-bold text-[#F7941D] hover:underline cursor-pointer"
                  >
                    + Tambah Tugas
                  </button>
                </div>

                {selectedDayEvents.length === 0 ? (
                  <p className="text-xs text-gray-500">Tidak ada tugas atau deadline proyek pada tanggal ini.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {selectedDayEvents.map((ev) => (
                      <button
                        key={`sel-${ev.eventId}`}
                        type="button"
                        onClick={() => setDetailEvent(ev)}
                        className="text-left p-3 rounded-2xl border border-gray-200/80 hover:border-[#F7941D] bg-[#F8F9FB]/60 hover:bg-white transition-all flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                ev.isDone
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : ev.isProjectDeadline
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-[#FFF1E0] text-[#D97706] border-orange-200"
                              }`}
                            >
                              {ev.sprint || "Sprint 1"}
                            </span>
                            {ev.projectTitle && (
                              <span className="text-[11px] text-gray-500 truncate">{ev.projectTitle}</span>
                            )}
                          </div>
                          <p className="text-xs font-bold text-gray-900 truncate">{ev.title}</p>
                        </div>
                        <span className="text-xs font-extrabold text-[#F7941D] shrink-0">{ev.progress}%</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* GitHub-style Contribution Heatmap */}
            <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-base font-bold text-gray-900">Heatmap Kontribusi (6 Bulan Terakhir)</h2>
                  <p className="text-xs text-gray-500">
                    {recap?.totalContributions ?? 0} total aksi di {recap?.ownedProjectsCount ?? 0} proyek dimiliki &{" "}
                    {recap?.collaborationProjectsCount ?? 0} kolaborasi diikuti.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500">
                  <span>Sedikit</span>
                  <span className="w-3 h-3 rounded-xs bg-gray-100 border border-gray-200" />
                  <span className="w-3 h-3 rounded-xs bg-orange-100" />
                  <span className="w-3 h-3 rounded-xs bg-orange-300" />
                  <span className="w-3 h-3 rounded-xs bg-[#F7941D]" />
                  <span className="w-3 h-3 rounded-xs bg-[#D97706]" />
                  <span>Banyak</span>
                </div>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="inline-flex gap-1.5">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1.5">
                      {week.map((day) => {
                        const lvl =
                          day.count === 0
                            ? "bg-gray-100"
                            : day.count === 1
                            ? "bg-orange-100"
                            : day.count <= 3
                            ? "bg-orange-300"
                            : day.count <= 5
                            ? "bg-[#F7941D]"
                            : "bg-[#D97706]";
                        return (
                          <div
                            key={day.date}
                            title={`${day.date}: ${day.count} kontribusi`}
                            className={`w-3.5 h-3.5 rounded-xs ${lvl}`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Activity Log Feed */}
            <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-gray-900">Activity Log Kolaborator</h2>
                  <p className="text-xs text-gray-500">Catatan aktivitas terbaru di seluruh proyek yang Anda ikuti.</p>
                </div>
                <select
                  value={logProjectFilter}
                  onChange={(e) => setLogProjectFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-700 focus:outline-none"
                >
                  <option value="all">Semua Proyek</option>
                  {projects.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              {filteredLogs.length === 0 ? (
                <p className="text-sm text-gray-500 py-6 text-center">Belum ada aktivitas tercatat.</p>
              ) : (
                <div className="divide-y divide-gray-100">
                  {filteredLogs.slice(0, 40).map((log) => (
                    <div key={log.activityLogId} className="py-3.5 flex items-start gap-3">
                      <Avatar src={log.profilePicture} name={log.namaLengkap} size={34} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800">
                          <span className="font-bold text-gray-900">{log.namaLengkap}</span>{" "}
                          <span className="text-gray-600">{log.message}</span>
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-gray-400">
                          <span>{formatDateTimeId(log.timestamp)}</span>
                          {log.projectTitle && (
                            <Link
                              href={`/projects/${log.projectId}`}
                              className="font-semibold text-[#F7941D] hover:underline"
                            >
                              {log.projectTitle}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Task / Running Project Detail Overlay Modal */}
      {detailEvent && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDetailEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200/80 max-h-[90vh] flex flex-col"
          >
            {/* Header Cover */}
            <div className="relative h-32 bg-gradient-to-r from-[#FFF1E0] via-[#FFE6C7] to-[#FFF8EE] shrink-0">
              {detailEvent.projectPicture && (
                <img
                  src={detailEvent.projectPicture}
                  alt={detailEvent.projectTitle || detailEvent.title}
                  className="w-full h-full object-cover opacity-85"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-transparent" />
              <button
                type="button"
                onClick={() => setDetailEvent(null)}
                className="absolute top-3.5 right-3.5 p-2 rounded-full bg-white/90 hover:bg-white text-gray-700 shadow-sm cursor-pointer"
                aria-label="Tutup detail"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    detailEvent.isProjectDeadline
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-[#FFF1E0] text-[#D97706] border-orange-200"
                  }`}
                >
                  {detailEvent.isProjectDeadline ? "Deadline Project" : `Tugas • ${detailEvent.sprint || "Sprint 1"}`}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    detailEvent.isDone
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-white/95 text-gray-800 border-gray-200"
                  }`}
                >
                  {detailEvent.isDone ? "Selesai" : "Sedang Berjalan"}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4 overflow-y-auto">
              <div>
                <h3 className="text-xl font-extrabold text-gray-900 leading-snug">{detailEvent.title}</h3>
                {detailEvent.projectTitle && (
                  <p className="text-xs font-semibold text-[#F7941D] mt-1 inline-flex items-center gap-1.5">
                    <FolderKanban className="w-3.5 h-3.5" />
                    Proyek: {detailEvent.projectTitle}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 bg-[#F8F9FB] rounded-2xl p-3.5 border border-gray-200/70">
                <div>
                  <p className="text-[11px] text-gray-500 font-medium">Tenggat Waktu</p>
                  <p className="text-xs font-bold text-gray-900 mt-0.5 inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#F7941D]" />
                    {formatDateTimeId(detailEvent.deadline)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-gray-500 font-medium">Progres Berjalan</p>
                  <p className="text-xs font-extrabold text-[#F7941D] mt-0.5 inline-flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" />
                    {detailEvent.progress}%
                  </p>
                </div>
              </div>

              <div>
                <div className="w-full h-2.5 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.max(0, detailEvent.progress))}%` }}
                    className={`h-full rounded-full transition-all ${
                      detailEvent.isDone
                        ? "bg-emerald-500"
                        : "bg-gradient-to-r from-[#F7941D] to-[#F5C344]"
                    }`}
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-bold text-gray-700 mb-1">Deskripsi</p>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {detailEvent.description || "Tidak ada deskripsi tambahan."}
                </p>
              </div>

              {detailEvent.notes && (
                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70">
                  <p className="text-xs font-bold text-amber-900 mb-1 inline-flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Catatan Pengerjaan
                  </p>
                  <p className="text-xs text-amber-800">{detailEvent.notes}</p>
                </div>
              )}

              {/* Actions */}
              <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {detailEvent.projectId && (
                    <>
                      <Link
                        href={`/projects/${detailEvent.projectId}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:border-[#F7941D] text-xs font-bold text-gray-800"
                      >
                        Detail Proyek
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                      <Link
                        href={`/messages?projectId=${detailEvent.projectId}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:border-[#F7941D] text-xs font-bold text-gray-800"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#F7941D]" />
                        Chat Tim
                      </Link>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!detailEvent.isProjectDeadline && !detailEvent.isDone && (
                    <button
                      type="button"
                      onClick={() => openEditModal(detailEvent)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                  {!detailEvent.isDone && (
                    <button
                      type="button"
                      onClick={() => handleMarkDone(detailEvent)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Tandai Selesai
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editingTask ? "Edit Jadwal Tugas" : "Tambah Jadwal Tugas"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Tugas *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Contoh: Implementasi API Notifikasi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              {!editingTask && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Proyek Terkait</label>
                  <select
                    value={formProjectId}
                    onChange={(e) => setFormProjectId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:border-[#F7941D] focus:outline-none"
                  >
                    <option value="">Tugas Pribadi (Tanpa Proyek)</option>
                    {projects.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Sprint / Label</label>
                  <input
                    type="text"
                    value={formSprint}
                    onChange={(e) => setFormSprint(e.target.value)}
                    placeholder="Sprint 1"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Tenggat Waktu *</label>
                  <input
                    type="datetime-local"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                  />
                </div>
              </div>

              {!editingTask && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Pengingat (Opsional)</label>
                  <input
                    type="datetime-local"
                    value={formReminder}
                    onChange={(e) => setFormReminder(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-gray-700 mb-1">
                  <span>Progres Pengerjaan</span>
                  <span className="text-[#F7941D] font-bold">{formProgress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={formProgress}
                  onChange={(e) => setFormProgress(Number(e.target.value))}
                  className="w-full accent-[#F7941D]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Detail pekerjaan atau acceptance criteria..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Catatan (Opsional)</label>
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Catatan tambahan atau tautan PR..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-xs font-bold"
                >
                  {saving ? "Menyimpan..." : "Simpan Tugas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="max-w-6xl mx-auto h-96 bg-white rounded-3xl border border-gray-200 animate-pulse" />
        </AppShell>
      }
    >
      <TasksPageContent />
    </Suspense>
  );
}
