"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Circle, FolderKanban } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatDateTimeId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { NotificationItem } from "@/lib/types";

export default function NotificationsPage() {
  const { user, refreshUnreadCount } = useAuth();
  const { showSuccess, showError } = useToast();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<NotificationItem[]>("/api/v1/notifications");
      setItems(data || []);
      await refreshUnreadCount();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat notifikasi");
    } finally {
      setLoading(false);
    }
  }, [user, refreshUnreadCount, showError]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkRead = async (id: number) => {
    try {
      await apiFetch(`/api/v1/notifications/${id}/read`, { method: "PATCH" });
      setItems((prev) => prev.map((n) => (n.notificationId === id ? { ...n, isRead: true } : n)));
      await refreshUnreadCount();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menandai notifikasi");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const updated = await apiFetch<NotificationItem[]>("/api/v1/notifications/read-all", { method: "PATCH" });
      setItems(updated || []);
      await refreshUnreadCount();
      showSuccess("Semua notifikasi ditandai telah dibaca.");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menandai semua notifikasi");
    }
  };

  const visibleItems = filter === "unread" ? items.filter((n) => !n.isRead) : items;
  const unreadCount = items.filter((n) => !n.isRead).length;

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <Bell className="w-12 h-12 text-[#F7941D] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Pusat Notifikasi</h1>
          <p className="text-sm text-gray-500 mt-1 mb-5">
            Masuk untuk melihat pembaruan kolaborasi, pengingat deadline, dan pesan tim Anda.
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
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Notifikasi</h1>
            <p className="text-sm text-gray-500">
              {unreadCount > 0 ? `${unreadCount} notifikasi belum dibaca` : "Semua notifikasi sudah terbaca"}
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#F7941D] text-xs font-bold text-gray-800 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4 text-[#F7941D]" />
              Tandai Semua Dibaca
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setFilter("all")}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              filter === "all" ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200" : "bg-white border border-gray-200 text-gray-600"
            }`}
          >
            Semua ({items.length})
          </button>
          <button
            onClick={() => setFilter("unread")}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              filter === "unread" ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200" : "bg-white border border-gray-200 text-gray-600"
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-24 bg-white rounded-2xl border border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
            <Bell className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="font-bold text-gray-800">Tidak ada notifikasi</p>
            <p className="text-xs text-gray-500 mt-1">Semua pembaruan kolaborasi dan tenggat waktu akan muncul di sini.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleItems.map((n) => {
              const targetHref =
                n.type === "NEW_MESSAGE" && n.projectId
                  ? `/messages?projectId=${n.projectId}`
                  : n.type === "RECOMMENDATION"
                  ? "/collaborations"
                  : n.projectId
                  ? `/projects/${n.projectId}`
                  : null;

              return (
                <div
                  key={n.notificationId}
                  onClick={() => {
                    if (!n.isRead) handleMarkRead(n.notificationId);
                  }}
                  className={`rounded-2xl border p-4 sm:p-5 transition-colors flex items-start justify-between gap-4 ${
                    n.isRead
                      ? "bg-white border-gray-200/80"
                      : "bg-[#FFFBF5] border-orange-200 shadow-2xs cursor-pointer"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        n.isRead ? "bg-gray-100 text-gray-400" : "bg-[#FFF1E0] text-[#F7941D]"
                      }`}
                    >
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-gray-900">{n.title}</p>
                        {!n.isRead && <Circle className="w-2 h-2 fill-[#F7941D] text-[#F7941D] shrink-0" />}
                      </div>
                      <p className="text-xs sm:text-sm text-gray-600 mt-0.5 leading-relaxed">{n.message}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-gray-400">
                        <span>{formatDateTimeId(n.createdAt)}</span>
                        {n.project?.title && (
                          <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                            <FolderKanban className="w-3 h-3" />
                            {n.project.title}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {targetHref && (
                    <Link
                      href={targetHref}
                      onClick={() => {
                        if (!n.isRead) handleMarkRead(n.notificationId);
                      }}
                      className="px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-[#F7941D] text-xs font-bold text-gray-700 shrink-0"
                    >
                      Buka
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
