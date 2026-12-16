"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Building2, Search, Star, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { ProjectCard } from "@/components/ProjectCard";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { Project } from "@/lib/types";

interface SearchUserResult {
  userId: number;
  namaLengkap: string;
  username: string;
  profilePicture: string | null;
  bio: string;
  institusi: string;
  posisiSaatIni: string;
  keahlian: string[];
  averageRating: number;
}

function SearchPageContent() {
  const searchParams = useSearchParams();
  const query = (searchParams.get("query") || searchParams.get("q") || "").trim();
  const { user } = useAuth();
  const { showError } = useToast();

  const [tab, setTab] = useState<"all" | "projects" | "users">("all");
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<SearchUserResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query) {
      setProjects([]);
      setUsers([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiFetch<{ users: SearchUserResult[]; projects: Project[] }>(
      `/api/v1/search?query=${encodeURIComponent(query)}`,
      { skipAuth: !user }
    )
      .then((res) => {
        if (!cancelled) {
          setProjects(res?.projects || []);
          setUsers(res?.users || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showError(err instanceof ApiError ? err.message : "Gagal melakukan pencarian");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [query, user, showError]);

  const totalResults = projects.length + users.length;

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            {query ? `Hasil Pencarian: "${query}"` : "Pencarian Global"}
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {query
              ? `Ditemukan ${projects.length} proyek dan ${users.length} talenta.`
              : "Gunakan kolom pencarian di atas untuk mencari proyek, nama, @username, atau skill tags."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: `Semua (${totalResults})` },
            { id: "projects", label: `Proyek (${projects.length})` },
            { id: "users", label: `Talenta (${users.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                tab === t.id
                  ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-64 bg-white rounded-2xl border border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : !query ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
            <Search className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="font-bold text-gray-800">Masukkan kata kunci pencarian</p>
          </div>
        ) : totalResults === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
            <Search className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="font-bold text-gray-800">Tidak ada hasil untuk &ldquo;{query}&rdquo;</p>
            <p className="text-xs text-gray-500 mt-1">Coba kata kunci lain atau jelajahi semua proyek di Marketplace.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {(tab === "all" || tab === "users") && users.length > 0 && (
              <section>
                <h2 className="text-base font-bold text-gray-900 mb-3 inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#F7941D]" />
                  Talenta ({users.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {users.map((u) => (
                    <Link
                      key={u.userId}
                      href={`/users/${u.userId}`}
                      className="bg-white rounded-2xl border border-gray-200/80 hover:border-[#F7941D]/60 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar src={u.profilePicture} name={u.namaLengkap} size={46} />
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-gray-900 truncate">{u.namaLengkap}</p>
                              <p className="text-xs text-gray-500 truncate">
                                @{u.username} • {u.posisiSaatIni || "Kolaborator"}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 shrink-0">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {u.averageRating > 0 ? u.averageRating.toFixed(1) : "Baru"}
                          </span>
                        </div>

                        {u.institusi && (
                          <p className="text-[11px] text-gray-500 mt-2.5 inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3" /> {u.institusi}
                          </p>
                        )}
                        {u.bio && <p className="text-xs text-gray-600 mt-2 line-clamp-2">{u.bio}</p>}
                      </div>

                      {u.keahlian && u.keahlian.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-3 border-t border-gray-100">
                          {u.keahlian.slice(0, 4).map((sk) => (
                            <span
                              key={sk}
                              className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FFF1E0] text-[#D97706] border border-orange-200/70"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {(tab === "all" || tab === "projects") && projects.length > 0 && (
              <section>
                <h2 className="text-base font-bold text-gray-900 mb-3">Proyek ({projects.length})</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {projects.map((p) => (
                    <ProjectCard key={p.id} project={p} />
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="max-w-6xl mx-auto h-96 bg-white rounded-3xl border border-gray-200 animate-pulse" />
        </AppShell>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
