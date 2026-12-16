"use client";

import React from "react";

const STATUS_MAP: Record<string, { label: string; classes: string }> = {
  OPEN: { label: "Sedang Berjalan", classes: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  "NOT OPEN": { label: "Belum Dimulai", classes: "bg-amber-50 text-amber-700 border-amber-200" },
  HOLD: { label: "Ditunda", classes: "bg-slate-100 text-slate-700 border-slate-200" },
  DONE: { label: "Selesai", classes: "bg-blue-50 text-blue-700 border-blue-200" },
  COMPLETED: { label: "Selesai", classes: "bg-blue-50 text-blue-700 border-blue-200" },
  PENDING: { label: "Menunggu", classes: "bg-amber-50 text-amber-700 border-amber-200" },
  ACCEPTED: { label: "Diterima", classes: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  DECLINED: { label: "Ditolak", classes: "bg-red-50 text-red-700 border-red-200" },
};

export function StatusBadge({ status }: { status?: string | null }) {
  const key = (status || "OPEN").toUpperCase();
  const cfg = STATUS_MAP[key] || { label: status || "Aktif", classes: "bg-gray-100 text-gray-700 border-gray-200" };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}>
      {cfg.label}
    </span>
  );
}

export function isProjectFinished(status?: string | null): boolean {
  const s = (status || "").toUpperCase();
  return s === "DONE" || s === "COMPLETED" || s === "CLOSED" || s === "SELESAI";
}

export function formatDateId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTimeId(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
