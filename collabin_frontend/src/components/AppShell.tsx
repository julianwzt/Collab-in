"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  FolderKanban,
  CalendarCheck2,
  MessageSquare,
  User as UserIcon,
  Bell,
  Search,
  Plus,
  LogOut,
  Briefcase,
  Home,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Avatar } from "./Avatar";

const NAV_ITEMS = [
  { href: "/marketplace", label: "Marketplace", icon: Compass },
  { href: "/collaborations", label: "Kolaborasi", icon: FolderKanban },
  { href: "/tasks", label: "Tugas & Recap", icon: CalendarCheck2 },
  { href: "/messages", label: "Pesan", icon: MessageSquare },
  { href: "/portfolios", label: "Portofolio", icon: Briefcase },
  { href: "/profile", label: "Profil", icon: UserIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, unreadNotifications, logout } = useAuth();
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined" && pathname === "/search") {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("query") || "";
      setSearchTerm(q);
    }
  }, [pathname]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) return;
    router.push(`/search?query=${encodeURIComponent(q)}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-[#FFF1E0] border-t-[#F7941D] animate-spin" />
          <p className="text-sm text-gray-500 font-medium">Memuat Collab-in...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F8F9FB]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-gray-200/80 z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-gray-100">
          <Link href="/marketplace" className="flex items-center gap-2.5">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-9 h-9 rounded-xl object-contain" />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-gray-900">
                Collab<span className="text-[#F7941D]">-in</span>
              </span>
              <p className="text-[10px] text-gray-400 leading-none">Open Collaboration</p>
            </div>
          </Link>
          <Link
            href="/"
            title="Halaman Utama"
            className="p-1.5 rounded-lg text-gray-400 hover:text-[#F7941D] hover:bg-[#FFF1E0]/60 transition-colors"
          >
            <Home className="w-4 h-4" />
          </Link>
        </div>

        <div className="p-4">
          <Link
            href="/projects/new"
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-semibold text-sm shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Buat Project
          </Link>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FFF1E0] text-[#D97706] font-semibold"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? "text-[#F7941D]" : "text-gray-400"}`} />
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/notifications"
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              pathname.startsWith("/notifications")
                ? "bg-[#FFF1E0] text-[#D97706] font-semibold"
                : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            }`}
          >
            <span className="flex items-center gap-3">
              <Bell className={`w-4 h-4 ${pathname.startsWith("/notifications") ? "text-[#F7941D]" : "text-gray-400"}`} />
              Notifikasi
            </span>
            {unreadNotifications > 0 && (
              <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#F7941D] text-white">
                {unreadNotifications > 99 ? "99+" : unreadNotifications}
              </span>
            )}
          </Link>
        </nav>

        <div className="p-4 border-t border-gray-100">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <Link href="/profile" className="flex items-center gap-2.5 min-w-0">
                <Avatar src={user.profilePicture} name={user.namaLengkap} size={36} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-900 truncate">{user.namaLengkap}</p>
                  <p className="text-[11px] text-gray-500 truncate">@{user.username || "user"}</p>
                </div>
              </Link>
              <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                title="Keluar"
                className="p-2 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link
                href="/login"
                className="block w-full text-center py-2 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 transition-colors"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="block w-full text-center py-2 rounded-xl border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
              >
                Daftar Akun
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur-md border-b border-gray-200/80 px-4 sm:px-6 flex items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-2 lg:hidden shrink-0">
            <Link href="/marketplace" className="flex items-center gap-2">
              <img src="/images/collabin_icon.png" alt="Collab-in" className="w-8 h-8 rounded-lg" />
              <span className="font-extrabold text-gray-900 hidden sm:inline">
                Collab<span className="text-[#F7941D]">-in</span>
              </span>
            </Link>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex-1 max-w-xl relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari proyek, nama, @username, atau skill tags..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-gray-100/80 border border-transparent focus:bg-white focus:border-[#F7941D] focus:outline-none text-sm transition-all"
            />
          </form>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/projects/new"
              className="lg:hidden inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F7941D] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              Buat
            </Link>
            <Link
              href="/notifications"
              className="relative p-2 rounded-xl hover:bg-gray-100 text-gray-600 transition-colors"
              aria-label="Notifikasi"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#F7941D] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </Link>
            {user ? (
              <Link href="/profile" className="hidden sm:flex items-center gap-2 pl-2 border-l border-gray-200">
                <Avatar src={user.profilePicture} name={user.namaLengkap} size={34} />
              </Link>
            ) : (
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-xl bg-[#F5C344] text-gray-900 font-semibold text-xs hover:bg-[#eab530]"
              >
                Masuk
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-gray-200 z-30 flex items-center justify-around h-16 px-1">
        {[
          { href: "/marketplace", label: "Explore", icon: Compass },
          { href: "/collaborations", label: "Kolab", icon: FolderKanban },
          { href: "/tasks", label: "Tugas", icon: CalendarCheck2 },
          { href: "/messages", label: "Pesan", icon: MessageSquare },
          { href: "/portfolios", label: "Karya", icon: Briefcase },
          { href: "/profile", label: "Profil", icon: UserIcon },
        ].map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium px-2 py-1 rounded-lg ${
                active ? "text-[#F7941D] font-semibold" : "text-gray-500"
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
