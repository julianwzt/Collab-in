"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FolderKanban, Search, Check, X, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge, formatDateId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { CollaborationItem, Project, RecommendationItem } from "@/lib/types";

export default function CollaborationsPage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [tab, setTab] = useState<"owned" | "joined" | "recommendations">("owned");
  const [search, setSearch] = useState("");
  const [ownedProjects, setOwnedProjects] = useState<Project[]>([]);
  const [joinedCollabs, setJoinedCollabs] = useState<CollaborationItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dash, recs] = await Promise.all([
        apiFetch<{ ownedProjects: Project[]; requestCollab: CollaborationItem[] }>(
          "/api/v1/collaboration/dashboard"
        ),
        apiFetch<RecommendationItem[]>("/api/v1/recommendations"),
      ]);
      setOwnedProjects(dash?.ownedProjects || []);
      setJoinedCollabs(dash?.requestCollab || []);
      setRecommendations(recs || []);
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat daftar kolaborasi");
    } finally {
      setLoading(false);
    }
  }, [user, showError]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRespondRec = async (recId: number, action: "ACCEPT" | "REJECT") => {
    try {
      await apiFetch(`/api/v1/recommendations/${recId}/respond`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      showSuccess(action === "ACCEPT" ? "Rekomendasi diterima!" : "Rekomendasi ditolak.");
      await loadDashboard();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memproses rekomendasi");
    }
  };

  const filteredOwned = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ownedProjects;
    return ownedProjects.filter((p) => p.title.toLowerCase().includes(q));
  }, [ownedProjects, search]);

  const filteredJoined = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return joinedCollabs;
    return joinedCollabs.filter(
      (c) =>
        c.project.title.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
    );
  }, [joinedCollabs, search]);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Kolaborasi Saya</h1>
            <p className="text-sm text-gray-500">Kelola proyek yang Anda buat, ikuti, dan rekomendasi tim.</p>
          </div>
          <Link
            href="/projects/new"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm"
          >
            + Buat Project
          </Link>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari Kolaborasi"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { id: "owned", label: `Proyek Dimiliki (${ownedProjects.length})` },
              { id: "joined", label: `Kolaborasi Diikuti (${joinedCollabs.length})` },
              { id: "recommendations", label: `Rekomendasi (${recommendations.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  tab === t.id
                    ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                    : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {!user ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-10 text-center">
            <p className="text-sm text-gray-600 mb-3">Silakan masuk terlebih dahulu untuk melihat daftar kolaborasi.</p>
            <Link href="/login" className="px-5 py-2.5 rounded-xl bg-[#F5C344] text-gray-900 font-bold text-sm">
              Masuk
            </Link>
          </div>
        ) : loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-28 bg-white rounded-2xl border border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : tab === "owned" ? (
          filteredOwned.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
              <FolderKanban className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="font-bold text-gray-800">Belum ada kolaborasi</p>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                Buat proyek pertama Anda untuk mulai merekrut kolaborator.
              </p>
              <Link
                href="/projects/new"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#F7941D] text-white text-xs font-bold"
              >
                + Buat Project Baru
              </Link>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredOwned.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col justify-between gap-4 hover:border-orange-200 transition-colors">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <StatusBadge status={p.status} />
                      {p.pendingCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                          {p.pendingCount} menunggu ACC
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-gray-900">{p.title}</h3>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2">{p.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs">
                    <span className="text-gray-500">
                      {p.memberCount} anggota • {p.deadline ? formatDateId(p.deadline) : "Tanpa tenggat"}
                    </span>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/messages?projectId=${p.id}`}
                        className="px-3 py-1.5 rounded-xl border border-gray-200 text-gray-700 font-semibold hover:border-[#F7941D]"
                      >
                        Chat
                      </Link>
                      <Link
                        href={`/projects/${p.id}`}
                        className="px-3.5 py-1.5 rounded-xl bg-[#F7941D] text-white font-bold hover:bg-[#e58412]"
                      >
                        Lihat Detail
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : tab === "joined" ? (
          filteredJoined.length === 0 ? (
            <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
              <FolderKanban className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="font-bold text-gray-800">Belum ada kolaborasi</p>
              <p className="text-xs text-gray-500 mt-1 mb-4">
                Jelajahi Marketplace untuk bergabung ke proyek menarik.
              </p>
              <Link
                href="/marketplace"
                className="inline-block px-5 py-2.5 rounded-xl bg-[#F5C344] text-gray-900 text-xs font-bold"
              >
                Jelajahi Marketplace
              </Link>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filteredJoined.map((c) => (
                <div key={c.collaborationId} className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <StatusBadge status={c.status} />
                      <span className="text-xs font-semibold text-[#D97706] bg-[#FFF1E0] px-2.5 py-0.5 rounded-full">
                        Peran: {c.role}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-gray-900">{c.project.title}</h3>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2">{c.project.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs">
                    <span className="text-gray-500">Owner: {c.owner?.fullName || "-"}</span>
                    <Link
                      href={`/projects/${c.projectId}`}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-900 text-white font-bold hover:bg-gray-800"
                    >
                      Lihat Detail
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : recommendations.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
            <Sparkles className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="font-bold text-gray-800">Belum ada rekomendasi</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recommendations.map((r) => (
              <div key={r.recommendationId} className="bg-white rounded-2xl border border-gray-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold text-[#F7941D]">{r.projectTitle}</span>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-sm text-gray-800">{r.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    Dari: {r.recUserName} → Kepada: {r.toUserName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/projects/${r.projectId}`}
                    className="px-3.5 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
                  >
                    Buka Proyek
                  </Link>
                  {r.toUser === user.userId && r.status === "PENDING" && (
                    <>
                      <button
                        onClick={() => handleRespondRec(r.recommendationId, "ACCEPT")}
                        className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> Terima
                      </button>
                      <button
                        onClick={() => handleRespondRec(r.recommendationId, "REJECT")}
                        className="px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Tolak
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
