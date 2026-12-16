"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search, SlidersHorizontal, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProjectCard } from "@/components/ProjectCard";
import { isProjectFinished } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { Project } from "@/lib/types";

const CATEGORIES = [
  "Semua",
  "Web Dev",
  "Mobile Dev",
  "UI/UX Design",
  "Backend",
  "Data & AI",
  "Game Dev",
  "IoT",
  "Cyber Security",
  "DevOps & Cloud",
];

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "Mobile Dev": ["mobile", "android", "ios", "flutter", "kotlin", "swift", "react native"],
  "Web Dev": ["web", "frontend", "front end", "fullstack", "react", "next", "vue", "laravel"],
  "UI/UX Design": ["ui", "ux", "design", "figma", "desain"],
  Backend: ["backend", "back end", "api", "server", "database", "django", "spring", "golang"],
  "Data & AI": ["data", "machine learning", "ml", "ai", "computer vision", "nlp"],
  "Game Dev": ["game", "unity", "unreal"],
  IoT: ["iot", "internet of things", "embedded", "hardware"],
  "Cyber Security": ["security", "cyber", "keamanan"],
  "DevOps & Cloud": ["devops", "cloud", "docker", "kubernetes", "infrastructure"],
};

export default function MarketplacePage() {
  const { user } = useAuth();
  const { showError } = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [sortBy, setSortBy] = useState<"newest" | "recommended" | "oldest" | "deadline">("newest");
  const [statusFilter, setStatusFilter] = useState<"Semua" | "Mencari Rekan" | "Selesai">("Semua");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    if (sortBy === "recommended") params.set("sort", "recommended");
    apiFetch<Project[]>(`/api/v1/projects${params.toString() ? `?${params.toString()}` : ""}`, {
      skipAuth: !user,
    })
      .then((data) => {
        if (!cancelled) setProjects(data || []);
      })
      .catch((err) => {
        if (!cancelled) {
          showError(err instanceof ApiError ? err.message : "Gagal memuat proyek marketplace");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, sortBy, showError]);

  const filtered = useMemo(() => {
    let list = [...projects];

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.some((c) => c.toLowerCase().includes(q)) ||
          (p.requiredSkills || []).some((s) => s.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== "Semua") {
      const keywords = CATEGORY_KEYWORDS[selectedCategory] || [selectedCategory.toLowerCase()];
      list = list.filter((p) => {
        const haystack = [...p.category, ...(p.requiredSkills || [])].map((x) => x.toLowerCase());
        return haystack.some((item) => keywords.some((k) => item.includes(k)));
      });
    }

    if (statusFilter !== "Semua") {
      list = list.filter((p) =>
        statusFilter === "Selesai" ? isProjectFinished(p.status) : !isProjectFinished(p.status)
      );
    }

    if (sortBy === "newest") {
      list.sort((a, b) => b.id - a.id);
    } else if (sortBy === "oldest") {
      list.sort((a, b) => a.id - b.id);
    } else if (sortBy === "deadline") {
      list.sort((a, b) => {
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
      });
    }

    return list;
  }, [projects, search, selectedCategory, statusFilter, sortBy]);

  return (
    <AppShell>
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-[#FFF1E0] via-[#FFF8EE] to-white rounded-3xl border border-orange-200/70 p-6 sm:p-8 mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D97706] bg-white px-3 py-1 rounded-full border border-orange-200 mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Marketplace Proyek
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            {user ? `Halo, ${user.namaLengkap.split(" ")[0]}!` : "Temukan Proyek Kolaborasi"}
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Eksplorasi proyek terbuka, cocokkan keahlian Anda, dan mulai berkolaborasi bersama tim terbaik.
          </p>
        </div>
        <Link
          href="/projects/new"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm shadow-xs shrink-0 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Buat Project Baru
        </Link>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 mb-6 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kolaborasi berdasarkan judul, kategori, atau skill..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-medium text-gray-700">
              <SlidersHorizontal className="w-3.5 h-3.5 text-gray-500" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="bg-transparent focus:outline-none font-semibold text-gray-800"
              >
                <option value="newest">Terbaru</option>
                {user && <option value="recommended">Rekomendasi Skill</option>}
                <option value="deadline">Deadline Terdekat</option>
                <option value="oldest">Terlama</option>
              </select>
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-xs font-semibold text-gray-800 focus:outline-none"
            >
              <option value="Semua">Semua Status</option>
              <option value="Mencari Rekan">Mencari Rekan</option>
              <option value="Selesai">Selesai</option>
            </select>
          </div>
        </div>

        {/* Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-all ${
                  active
                    ? "bg-[#F7941D] text-white border-[#F7941D] shadow-xs"
                    : "bg-gray-50 text-gray-600 border-gray-200 hover:border-[#F7941D]/50 hover:text-gray-900"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="bg-white rounded-2xl border border-gray-200 h-80 animate-pulse p-5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
          <p className="text-base font-bold text-gray-800">Proyek tidak ditemukan</p>
          <p className="text-sm text-gray-500 mt-1 mb-4">
            Coba ubah kata kunci pencarian atau filter kategori yang Anda pilih.
          </p>
          {(search || selectedCategory !== "Semua" || statusFilter !== "Semua") && (
            <button
              onClick={() => {
                setSearch("");
                setSelectedCategory("Semua");
                setStatusFilter("Semua");
              }}
              className="px-5 py-2 rounded-xl bg-[#FFF1E0] text-[#D97706] border border-orange-200 text-xs font-bold cursor-pointer"
            >
              Reset Semua Filter
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-gray-500">
            Menampilkan {filtered.length} proyek kolaborasi
          </p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
