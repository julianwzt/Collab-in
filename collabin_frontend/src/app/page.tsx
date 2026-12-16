"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Compass,
  FolderGit2,
  GitBranch,
  Layers,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Avatar } from "@/components/Avatar";
import { ProjectCard } from "@/components/ProjectCard";
import { apiFetch } from "@/lib/api";
import type { Project } from "@/lib/types";

const DISCIPLINES = [
  "Web Development",
  "Mobile Apps",
  "UI/UX Design",
  "Backend & API",
  "Data & AI",
  "IoT & Embedded",
  "DevOps & Cloud",
  "Cyber Security",
];

const CORE_FEATURES = [
  {
    icon: Compass,
    title: "Marketplace & Skill Matching",
    desc: "Eksplorasi proyek terbuka dengan filter kategori, tenggat waktu, dan pengurutan otomatis berdasarkan kecocokan skill Anda.",
    badge: "Eksplorasi",
    color: "bg-orange-50 text-[#F7941D] border-orange-200/70",
  },
  {
    icon: Users,
    title: "Manajemen Kolaborasi & Rekomendasi",
    desc: "Ajukan peran ke proyek pilihan, tinjau kandidat tim sebagai Project Owner, atau rekomendasikan rekan terbaik Anda.",
    badge: "Tim",
    color: "bg-amber-50 text-amber-700 border-amber-200/70",
  },
  {
    icon: CalendarCheck2,
    title: "Kalender Sprint & Pengingat Otomatis",
    desc: "Atur target sprint, perbarui progres tugas 0–100%, dan terima pengingat sebelum tenggat waktu proyek berakhir.",
    badge: "Produktivitas",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  },
  {
    icon: TrendingUp,
    title: "Activity Log & Contribution Heatmap",
    desc: "Pantau seluruh jejak aktivitas kolaborator secara transparan lengkap dengan grafik kontribusi tahunan bergaya GitHub.",
    badge: "Transparansi",
    color: "bg-blue-50 text-blue-700 border-blue-200/70",
  },
  {
    icon: MessageSquare,
    title: "Ruang Chat Tim Proyek",
    desc: "Diskusikan ide, pembagian tugas, dan kendala teknis langsung di ruang obrolan terdedikasi untuk setiap proyek aktif.",
    badge: "Komunikasi",
    color: "bg-purple-50 text-purple-700 border-purple-200/70",
  },
  {
    icon: Award,
    title: "Portofolio & Rating Terverifikasi",
    desc: "Pamerkan karya terbaik Anda dan bangun reputasi kredibel lewat ulasan serta rating objektif setelah proyek rampung.",
    badge: "Reputasi",
    color: "bg-rose-50 text-rose-700 border-rose-200/70",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Lengkapi Profil & Skill Tags",
    desc: "Daftarkan keahlian, institusi, bio, serta tautan GitHub/LinkedIn agar sistem dapat merekomendasikan proyek paling relevan.",
    image: "/images/rekomendasi_onboarding.png",
  },
  {
    step: "02",
    title: "Temukan atau Buat Proyek",
    desc: "Jelajahi proyek open-source di Marketplace atau publikasikan inisiatif Anda sendiri lengkap dengan kategori dan skill yang dicari.",
    image: "/images/kolaborasi_onboarding.png",
  },
  {
    step: "03",
    title: "Kelola Sprint, Chat & Aktivitas",
    desc: "Begitu bergabung, akses kalender tugas, ruang diskusi tim, dan catatan aktivitas kolaborator dalam satu workspace terpadu.",
    image: "/images/mentor_onboarding.png",
  },
];

const FAQS = [
  {
    q: "Apakah Collab-in gratis untuk mahasiswa dan kreator open-source?",
    a: "Ya, seluruh fitur kolaborasi mulai dari membuat proyek, melamar ke tim, mengelola tugas kalender, chat proyek, hingga portofolio dapat digunakan secara gratis.",
  },
  {
    q: "Bagaimana cara bergabung ke sebuah proyek di Marketplace?",
    a: "Buka halaman detail proyek yang Anda minati, tulis peran yang ingin diajukan (misalnya Frontend Next.js atau UI/UX Designer), lalu klik 'Bergabung Project ini'. Project Owner akan meninjau dan menyetujui permintaan Anda.",
  },
  {
    q: "Apa perbedaan proyek Public dan Private?",
    a: "Proyek Public tampil di Marketplace dan dapat ditemukan semua pengguna melalui pencarian. Proyek Private hanya terlihat oleh Project Owner dan kolaborator yang telah diterima.",
  },
  {
    q: "Kapan rating dan ulasan kolaborator bisa diberikan?",
    a: "Untuk menjaga objektivitas, Project Owner dapat memberikan rating bintang (1–5) dan ulasan kepada anggota tim setelah status proyek ditandai Selesai.",
  },
];

const HEATMAP_SAMPLE = [
  0, 1, 2, 0, 3, 2, 1, 0, 2, 4, 3, 1, 0, 1,
  1, 3, 2, 4, 2, 1, 0, 2, 3, 4, 2, 1, 2, 3,
  0, 1, 4, 3, 2, 0, 1, 3, 4, 4, 2, 1, 3, 2,
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [heroSearch, setHeroSearch] = useState("");
  const [featuredProjects, setFeaturedProjects] = useState<Project[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Project[]>("/api/v1/projects", { skipAuth: true })
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setFeaturedProjects(data.slice(0, 3));
        }
      })
      .catch(() => {
        // Fallback gracefully when backend is offline
      })
      .finally(() => {
        if (!cancelled) setLoadingProjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = heroSearch.trim();
    if (!q) {
      router.push("/marketplace");
      return;
    }
    router.push(`/search?query=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#1A1A1A] flex flex-col">
      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-gray-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-9 h-9 rounded-xl object-contain" />
            <div className="flex flex-col">
              <span className="text-xl font-extrabold text-gray-900 tracking-tight leading-none">
                Collab<span className="text-[#F7941D]">-in</span>
              </span>
              <span className="text-[10px] font-medium text-gray-400 tracking-wide mt-0.5">
                Open Collaboration
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-gray-600">
            <a href="#fitur" className="hover:text-[#F7941D] transition-colors">
              Fitur
            </a>
            <a href="#proyek" className="hover:text-[#F7941D] transition-colors">
              Proyek Pilihan
            </a>
            <a href="#cara-kerja" className="hover:text-[#F7941D] transition-colors">
              Cara Kerja
            </a>
            <a href="#faq" className="hover:text-[#F7941D] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {!loading && user ? (
              <>
                <Link
                  href="/marketplace"
                  className="px-4 py-2 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-xs sm:text-sm font-bold shadow-xs transition-colors inline-flex items-center gap-1.5"
                >
                  Buka Workspace
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/profile"
                  className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200"
                  title={user.namaLengkap}
                >
                  <Avatar src={user.profilePicture} name={user.namaLengkap} size={34} />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="px-4 sm:px-5 py-2.5 rounded-xl bg-[#F5C344] hover:bg-[#eab530] text-gray-900 text-xs sm:text-sm font-bold shadow-xs transition-colors"
                >
                  Daftar Gratis
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#FFFBF5] to-[#F8F9FB] pt-12 pb-16 lg:pt-20 lg:pb-24 border-b border-gray-200/60">
          {/* Subtle decorative blobs */}
          <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F7941D]/10 blur-3xl" />
          <div className="pointer-events-none absolute top-40 -left-24 w-80 h-80 rounded-full bg-[#F5C344]/15 blur-3xl" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Left */}
              <div className="lg:col-span-6">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF1E0] text-[#D97706] text-xs font-bold mb-6 border border-orange-200/80 shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5" />
                  Platform Kolaborasi Proyek Open-Source & Mahasiswa
                </span>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-gray-900 leading-[1.12] tracking-tight">
                  Bangun Proyek Impian Bersama{" "}
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F7941D] to-[#D97706]">
                    Talenta Terbaik
                  </span>
                </h1>

                <p className="mt-5 text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl">
                  Hubungkan developer, desainer UI/UX, dan peneliti dalam satu ekosistem terstruktur—dari rekrutmen tim,
                  sprint kalender, chat proyek, hingga portofolio dan reputasi terverifikasi.
                </p>

                {/* Quick Hero Search */}
                <form
                  onSubmit={handleHeroSearch}
                  className="mt-7 flex flex-col sm:flex-row gap-2.5 max-w-xl bg-white p-2 rounded-2xl border border-gray-200/90 shadow-sm focus-within:border-[#F7941D] transition-colors"
                >
                  <div className="relative flex-1">
                    <Search className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={heroSearch}
                      onChange={(e) => setHeroSearch(e.target.value)}
                      placeholder="Cari proyek IoT, React, UI/UX, atau talenta..."
                      className="w-full pl-10 pr-3 py-2.5 text-sm bg-transparent focus:outline-none text-gray-900 placeholder:text-gray-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors shrink-0 cursor-pointer"
                  >
                    Cari Sekarang
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>

                {/* Hero CTAs */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href={user ? "/projects/new" : "/register"}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-sm shadow-sm transition-all"
                  >
                    {user ? "Buat Proyek Baru" : "Mulai Berkolaborasi"}
                    <Zap className="w-4 h-4 text-[#F5C344]" />
                  </Link>
                  <Link
                    href="/marketplace"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white border border-gray-200 hover:border-[#F7941D] text-gray-800 font-semibold text-sm transition-all"
                  >
                    Jelajahi Marketplace
                    <Compass className="w-4 h-4 text-[#F7941D]" />
                  </Link>
                </div>

                {/* Trust Highlights */}
                <div className="mt-9 pt-7 border-t border-gray-200/80 grid grid-cols-3 gap-4 max-w-lg">
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-gray-900">Skill Match</p>
                    <p className="text-xs text-gray-500 mt-0.5">Rekomendasi berbasis keahlian</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-gray-900">Terpadu</p>
                    <p className="text-xs text-gray-500 mt-0.5">Sprint tugas, log & chat tim</p>
                  </div>
                  <div>
                    <p className="text-xl sm:text-2xl font-extrabold text-gray-900">Terukur</p>
                    <p className="text-xs text-gray-500 mt-0.5">Heatmap & rating objektif</p>
                  </div>
                </div>
              </div>

              {/* Hero Right: Interactive Workspace Showcase */}
              <div className="lg:col-span-6">
                <div className="relative bg-white rounded-3xl border border-gray-200/90 shadow-xl shadow-orange-950/5 p-5 sm:p-6">
                  {/* Mock Browser Top Bar */}
                  <div className="flex items-center justify-between pb-4 mb-5 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                      <span className="ml-2 text-xs font-semibold text-gray-400">workspace.collab-in</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Aktif Berkolaborasi
                    </span>
                  </div>

                  {/* Active Project Preview */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#FFFBF5] to-white border border-orange-200/70 p-4 mb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-[#F7941D] text-white flex items-center justify-center font-extrabold text-base shrink-0">
                          BS
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-gray-900">Aplikasi Bank Sampah Digital</h3>
                          <p className="text-xs text-gray-500">Dimas Pratama • Web & Mobile Dev</p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200 shrink-0">
                        Sedang Berjalan
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {["Next.js", "Django REST", "UI/UX Figma", "PostgreSQL"].map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200/70"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Two Widget Row */}
                  <div className="grid sm:grid-cols-2 gap-4 mb-4">
                    {/* Sprint Progress */}
                    <div className="rounded-2xl border border-gray-200/80 p-4 bg-gray-50/50">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-gray-800 inline-flex items-center gap-1.5">
                          <CalendarCheck2 className="w-3.5 h-3.5 text-[#F7941D]" />
                          Sprint 2 Progress
                        </span>
                        <span className="text-xs font-extrabold text-[#F7941D]">82%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden mb-3">
                        <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-[#F7941D] to-[#F5C344]" />
                      </div>
                      <div className="space-y-1.5 text-[11px] text-gray-600">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate">Integrasi API Marketplace</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate">Desain Sistem & Komponen</span>
                        </div>
                      </div>
                    </div>

                    {/* Team Chat & Rating */}
                    <div className="rounded-2xl border border-gray-200/80 p-4 bg-gray-50/50 flex flex-col justify-between">
                      <div>
                        <span className="text-xs font-bold text-gray-800 inline-flex items-center gap-1.5 mb-2">
                          <MessageSquare className="w-3.5 h-3.5 text-[#F7941D]" />
                          Diskusi Tim Terbaru
                        </span>
                        <div className="bg-white rounded-xl p-2.5 border border-gray-200/70 text-[11px] text-gray-700 leading-snug">
                          <span className="font-bold text-gray-900">Rina:</span> Mockup dashboard sudah siap dicek di Figma ya!
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[11px]">
                        <span className="text-gray-500 font-medium">Reputasi Tim</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          4.9 / 5.0
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Contribution Heatmap Strip */}
                  <div className="rounded-2xl border border-gray-200/80 p-4 bg-white">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs font-bold text-gray-800 inline-flex items-center gap-1.5">
                        <GitBranch className="w-3.5 h-3.5 text-[#F7941D]" />
                        Recap Kontribusi Tahunan
                      </span>
                      <span className="text-[11px] font-semibold text-gray-500">128 aktivitas tercatat</span>
                    </div>
                    <div className="grid grid-cols-14 gap-1.5">
                      {HEATMAP_SAMPLE.map((lvl, idx) => {
                        const tileColor =
                          lvl === 0
                            ? "bg-gray-100"
                            : lvl === 1
                            ? "bg-orange-100"
                            : lvl === 2
                            ? "bg-orange-300"
                            : lvl === 3
                            ? "bg-[#F7941D]"
                            : "bg-[#D97706]";
                        return <div key={idx} className={`h-3.5 rounded-sm ${tileColor}`} />;
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Disciplines Marquee / Strip */}
        <section className="bg-white border-b border-gray-200/70 py-5">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400 mr-2">
              Bidang Kolaborasi:
            </span>
            {DISCIPLINES.map((item) => (
              <Link
                key={item}
                href={`/search?query=${encodeURIComponent(item.split(" ")[0])}`}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-gray-50 hover:bg-[#FFF1E0] text-gray-700 hover:text-[#D97706] border border-gray-200/80 hover:border-orange-200 transition-colors"
              >
                {item}
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Live Marketplace Projects */}
        <section id="proyek" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D97706] uppercase tracking-wider mb-2">
                <FolderGit2 className="w-4 h-4" />
                Proyek Terbuka di Marketplace
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                Temukan Proyek yang Sedang Mencari Rekan
              </h2>
              <p className="text-sm text-gray-600 mt-1.5 max-w-2xl">
                Pilih proyek yang sesuai minat dan keahlianmu, lalu ajukan peran langsung kepada Project Owner.
              </p>
            </div>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-gray-200 hover:border-[#F7941D] text-sm font-bold text-gray-800 transition-colors shrink-0"
            >
              Lihat Semua Proyek
              <ArrowRight className="w-4 h-4 text-[#F7941D]" />
            </Link>
          </div>

          {loadingProjects ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white rounded-2xl border border-gray-200 h-80 animate-pulse" />
              ))}
            </div>
          ) : featuredProjects.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {featuredProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  title: "Aplikasi Bank Sampah Digital",
                  desc: "Platform pelacakan daur ulang berbasis komunitas dengan sistem poin dan jadwal penjemputan.",
                  tags: ["Next.js", "Django", "UI/UX"],
                  status: "Sedang Berjalan",
                },
                {
                  title: "Dashboard Monitoring IoT Kebun",
                  desc: "Visualisasi sensor kelembaban tanah dan suhu secara real-time lengkap dengan notifikasi otomatis.",
                  tags: ["IoT", "React", "MQTT"],
                  status: "Belum Dimulai",
                },
                {
                  title: "Deteksi Penyakit Daun Padi AI",
                  desc: "Model computer vision untuk membantu petani mengenali penyakit tanaman dari foto kamera.",
                  tags: ["Data & AI", "Python", "Mobile"],
                  status: "Sedang Berjalan",
                },
              ].map((demo) => (
                <Link
                  key={demo.title}
                  href="/marketplace"
                  className="group bg-white rounded-2xl border border-gray-200/80 hover:border-[#F7941D]/60 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {demo.status}
                      </span>
                      <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-[#F7941D] transition-colors" />
                    </div>
                    <h3 className="text-base font-bold text-gray-900 group-hover:text-[#F7941D] transition-colors">
                      {demo.title}
                    </h3>
                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">{demo.desc}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-5 pt-4 border-t border-gray-100">
                    {demo.tags.map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FFF1E0] text-[#D97706] border border-orange-200/70"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Core Features Bento Grid */}
        <section id="fitur" className="py-16 lg:py-20 bg-white border-y border-gray-200/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1E0] text-[#D97706] text-xs font-bold border border-orange-200 mb-3">
                <Layers className="w-3.5 h-3.5" />
                Ekosistem Lengkap
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                Semua yang Dibutuhkan Tim dalam Satu Tempat
              </h2>
              <p className="text-sm sm:text-base text-gray-600 mt-2">
                Dirancang khusus agar proses mencari rekan, membagi pekerjaan, hingga membangun rekam jejak karya berjalan
                mulus tanpa alat yang terpisah-pisah.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {CORE_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-3xl border border-gray-200/80 bg-[#F8F9FB]/60 hover:bg-white p-6 hover:shadow-md hover:border-orange-200 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${feat.color}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
                          {feat.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-gray-900 mb-2">{feat.title}</h3>
                      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{feat.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="cara-kerja" className="py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D97706] uppercase tracking-wider mb-2">
              <ShieldCheck className="w-4 h-4" />
              Alur Kolaborasi
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
              Mulai Berkolaborasi dalam 3 Langkah Mudah
            </h2>
            <p className="text-sm text-gray-600 mt-2">
              Dari menyiapkan profil hingga proyek selesai dan mendapatkan rating serta portofolio terverifikasi.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-3xl border border-gray-200/80 p-6 shadow-xs flex flex-col"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="px-3 py-1 rounded-full bg-[#FFF1E0] text-[#D97706] text-xs font-extrabold border border-orange-200">
                    Langkah {item.step}
                  </span>
                </div>
                <div className="h-44 rounded-2xl bg-[#FFFBF5] border border-orange-100 flex items-center justify-center p-4 mb-5">
                  <img src={item.image} alt={item.title} className="max-h-full w-auto object-contain" />
                </div>
                <h3 className="text-base font-bold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* FAQ Section */}
        <section id="faq" className="py-16 bg-white border-t border-gray-200/70">
          <div className="max-w-3xl mx-auto px-4 sm:px-6">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">Pertanyaan yang Sering Diajukan</h2>
              <p className="text-sm text-gray-600 mt-2">
                Informasi singkat mengenai cara kerja kolaborasi dan fitur di Collab-in.
              </p>
            </div>

            <div className="space-y-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-2xl border border-gray-200/90 bg-[#F8F9FB]/50 overflow-hidden transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-bold text-sm text-gray-900 hover:bg-gray-50 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4.5 h-4.5 text-gray-400 shrink-0 transition-transform duration-200 ${
                          isOpen ? "rotate-180 text-[#F7941D]" : ""
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-4 text-xs sm:text-sm text-gray-600 leading-relaxed border-t border-gray-100 pt-3 bg-white">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="py-14 lg:py-16 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto rounded-3xl bg-gradient-to-r from-[#1A1A1A] via-[#27272A] to-[#1A1A1A] text-white p-8 sm:p-12 relative overflow-hidden shadow-xl">
            <div className="pointer-events-none absolute -right-12 -top-12 w-64 h-64 rounded-full bg-[#F7941D]/25 blur-3xl" />
            <div className="pointer-events-none absolute -left-12 -bottom-12 w-56 h-56 rounded-full bg-[#F5C344]/20 blur-3xl" />

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5C344] mb-2">
                  <Briefcase className="w-4 h-4" />
                  Siap Wujudkan Proyek Berikutnya?
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                  Gabung Bersama Komunitas Kreator & Bangun Portofolio Nyata Hari Ini
                </h2>
                <p className="text-sm text-gray-300 mt-2.5 leading-relaxed">
                  Daftar dalam hitungan detik, lengkapi skill Anda, atau langsung telusuri proyek aktif yang sedang
                  membutuhkan kontributor.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  href={user ? "/marketplace" : "/register"}
                  className="px-6 py-3.5 rounded-2xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm inline-flex items-center gap-2 transition-colors"
                >
                  {user ? "Ke Marketplace" : "Buat Akun Gratis"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/marketplace"
                  className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold text-sm transition-colors"
                >
                  Lihat Proyek
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200/80 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-9 h-9 rounded-xl" />
            <div>
              <p className="text-base font-extrabold text-gray-900">
                Collab<span className="text-[#F7941D]">-in</span>
              </p>
              <p className="text-xs text-gray-500">
                Platform Kolaborasi Proyek Open-Source & Talenta Lintas Keahlian.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-gray-600">
            <Link href="/marketplace" className="hover:text-[#F7941D]">
              Marketplace
            </Link>
            <Link href="/collaborations" className="hover:text-[#F7941D]">
              Kolaborasi
            </Link>
            <Link href="/tasks" className="hover:text-[#F7941D]">
              Tugas & Recap
            </Link>
            <Link href="/messages" className="hover:text-[#F7941D]">
              Pesan Tim
            </Link>
            <Link href="/portfolios" className="hover:text-[#F7941D]">
              Portofolio
            </Link>
            <Link href="/privacy" className="hover:text-[#F7941D]">
              Kebijakan Privasi
            </Link>
            <Link href="/terms" className="hover:text-[#F7941D]">
              Syarat &amp; Ketentuan
            </Link>
            <Link href="/login" className="hover:text-[#F7941D]">
              Masuk
            </Link>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6 pt-6 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-gray-400">
          <p>© {new Date().getFullYear()} Collab-in. Dibangun untuk kolaborasi proyek yang lebih terstruktur.</p>
          <p>Marketplace • Kalender Tugas • Chat Proyek • Rating & Portofolio</p>
        </div>
      </footer>
    </div>
  );
}
