"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Building2,
  Camera,
  ExternalLink,
  Github,
  Globe,
  KeyRound,
  Linkedin,
  LogOut,
  MapPin,
  Plus,
  Save,
  Star,
  User as UserIcon,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { formatDateId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { PortfolioItem, User, UserRatingSummary } from "@/lib/types";

export default function ProfilePage() {
  const router = useRouter();
  const { user, setSession, logout } = useAuth();
  const { showSuccess, showError } = useToast();

  const [tab, setTab] = useState<"overview" | "edit" | "ratings">("overview");
  const [ratingSummary, setRatingSummary] = useState<UserRatingSummary | null>(null);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [loadingExtra, setLoadingExtra] = useState(true);

  // Edit profile form
  const [namaLengkap, setNamaLengkap] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [institusi, setInstitusi] = useState("");
  const [posisiSaatIni, setPosisiSaatIni] = useState("");
  const [lokasi, setLokasi] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [github, setGithub] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [website, setWebsite] = useState("");
  const [instagram, setInstagram] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const syncForm = useCallback((u: User) => {
    setNamaLengkap(u.namaLengkap || "");
    setUsername(u.username || "");
    setEmail(u.email || "");
    setPhoneNumber(u.phoneNumber || "");
    setInstitusi(u.institusi || "");
    setPosisiSaatIni(u.posisiSaatIni || "");
    setLokasi(u.lokasi || "");
    setBio(u.bio || "");
    setSkills(u.keahlian || []);
    setWhatsapp(u.whatsapp || "");
    setGithub(u.github || "");
    setLinkedin(u.linkedin || "");
    setWebsite(u.website || "");
    setInstagram(u.instagram || "");
    setAvatarPreview(u.profilePicture || null);
    setAvatarFile(null);
  }, []);

  useEffect(() => {
    if (!user) {
      setLoadingExtra(false);
      return;
    }
    syncForm(user);
    Promise.all([
      apiFetch<UserRatingSummary>(`/api/v1/ratings/users/${user.userId}`),
      apiFetch<PortfolioItem[]>(`/api/v1/portfolio/${user.userId}`),
    ])
      .then(([rat, port]) => {
        setRatingSummary(rat || null);
        setPortfolios(port || []);
      })
      .catch(() => {})
      .finally(() => setLoadingExtra(false));
  }, [user, syncForm]);

  const addSkill = () => {
    const val = skillInput.trim();
    if (!val) return;
    if (!skills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setSkills((prev) => [...prev, val]);
    }
    setSkillInput("");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaLengkap.trim()) {
      showError("Nama lengkap wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append(
        "data",
        JSON.stringify({
          namaLengkap: namaLengkap.trim(),
          username: username.trim(),
          email: email.trim() || undefined,
          phoneNumber: phoneNumber.trim(),
          institusi: institusi.trim(),
          posisiSaatIni: posisiSaatIni.trim(),
          lokasi: lokasi.trim(),
          bio: bio.trim(),
          keahlian: skills,
          whatsapp: whatsapp.trim(),
          github: github.trim(),
          linkedin: linkedin.trim(),
          website: website.trim(),
          instagram: instagram.trim(),
        })
      );
      if (avatarFile) {
        fd.append("profilePicture", avatarFile);
      }

      const updated = await apiFetch<User>("/api/v1/update/users/current", {
        method: "PATCH",
        body: fd,
      });
      if (updated.token) {
        setSession(updated.token, updated);
      }
      showSuccess("Profil berhasil diperbarui!");
      setTab("overview");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memperbarui profil");
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <UserIcon className="w-12 h-12 text-[#F7941D] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Profil Pengguna</h1>
          <p className="text-sm text-gray-500 mt-1 mb-5">
            Masuk untuk mengatur profil, keahlian, tautan portofolio, dan melihat reputasi kolaborasi Anda.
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
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Profile Header Card */}
        <div className="bg-white rounded-3xl border border-gray-200/80 overflow-hidden shadow-xs">
          <div className="h-28 bg-gradient-to-r from-[#FFF1E0] via-[#FFE6C7] to-[#FFF8EE]" />
          <div className="px-6 pb-6 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <Avatar
                src={user.profilePicture}
                name={user.namaLengkap}
                size={88}
                className="ring-4 ring-white shadow-sm"
              />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-gray-900">{user.namaLengkap}</h1>
                  {ratingSummary && ratingSummary.totalRatings > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {ratingSummary.averageRating.toFixed(1)} ({ratingSummary.totalRatings})
                    </span>
                  )}
                </div>
                <p className="text-xs font-medium text-gray-500">
                  @{user.username} • {user.posisiSaatIni || "Kreator Collab-in"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/reset-password"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Ubah Password
              </Link>
              <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </div>

          <div className="px-6 py-3 border-t border-gray-100 flex flex-wrap gap-2 bg-gray-50/40">
            {[
              { id: "overview", label: "Ringkasan Profil" },
              { id: "edit", label: "Edit Profil" },
              { id: "ratings", label: `Rating & Ulasan (${ratingSummary?.totalRatings || 0})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  tab === t.id ? "bg-[#FFF1E0] text-[#D97706] border border-orange-200" : "text-gray-600 hover:bg-gray-100"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === "overview" ? (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
                <h2 className="text-base font-bold text-gray-900 mb-3">Tentang Saya</h2>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {user.bio || "Belum ada bio. Klik 'Edit Profil' untuk memperkenalkan diri Anda kepada tim lain."}
                </p>

                <h3 className="text-sm font-bold text-gray-900 mt-6 mb-2.5">Keahlian & Skill Tags</h3>
                {user.keahlian && user.keahlian.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {user.keahlian.map((sk) => (
                      <span
                        key={sk}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500">Belum ada skill yang ditambahkan.</p>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-gray-900">Portofolio Pilihan</h2>
                  <Link href="/portfolios" className="text-xs font-bold text-[#F7941D] hover:underline">
                    Kelola Portofolio →
                  </Link>
                </div>
                {loadingExtra ? (
                  <div className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
                ) : portfolios.length === 0 ? (
                  <p className="text-xs text-gray-500">Belum ada karya portofolio yang diunggah.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {portfolios.slice(0, 4).map((p) => (
                      <div key={p.portfolioId} className="p-3.5 rounded-2xl border border-gray-200/80">
                        <p className="text-sm font-bold text-gray-900 truncate">{p.title}</p>
                        <p className="text-xs text-gray-500 line-clamp-2 mt-1">{p.description || "Tanpa deskripsi"}</p>
                        {p.fileUrl && (
                          <a
                            href={p.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F7941D] mt-2 hover:underline"
                          >
                            Buka Tautan <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-gray-200/80 p-6 space-y-4 h-fit">
              <h2 className="text-base font-bold text-gray-900">Informasi & Tautan</h2>
              <div className="space-y-3 text-xs text-gray-700">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{user.institusi || "Institusi belum diisi"}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{user.lokasi || "Lokasi belum diisi"}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Briefcase className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>{user.email || user.phoneNumber || "Kontak belum diisi"}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2.5 text-xs">
                {user.github && (
                  <a
                    href={user.github.startsWith("http") ? user.github : `https://github.com/${user.github}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Github className="w-4 h-4" /> GitHub
                  </a>
                )}
                {user.linkedin && (
                  <a
                    href={user.linkedin.startsWith("http") ? user.linkedin : `https://linkedin.com/in/${user.linkedin}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Linkedin className="w-4 h-4" /> LinkedIn
                  </a>
                )}
                {user.website && (
                  <a
                    href={user.website.startsWith("http") ? user.website : `https://${user.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Globe className="w-4 h-4" /> Website
                  </a>
                )}
              </div>
            </div>
          </div>
        ) : tab === "ratings" ? (
          <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
            <h2 className="text-base font-bold text-gray-900 mb-4">Rating & Ulasan Kolaborasi</h2>
            {!ratingSummary || ratingSummary.ratings.length === 0 ? (
              <p className="text-sm text-gray-500 py-6 text-center">Belum ada ulasan dari Project Owner.</p>
            ) : (
              <div className="space-y-4">
                {ratingSummary.ratings.map((r) => (
                  <div key={r.ratingId} className="p-4 rounded-2xl border border-gray-200/80 bg-[#F8F9FB]/50">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={r.ownerProfilePicture} name={r.ownerName} size={36} />
                        <div>
                          <p className="text-sm font-bold text-gray-900">{r.ownerName}</p>
                          <p className="text-[11px] text-gray-500">Proyek: {r.projectTitle}</p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold border border-amber-200">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {r.ratingValue}/5
                      </span>
                    </div>
                    {r.review && <p className="text-xs sm:text-sm text-gray-700 mt-2">{r.review}</p>}
                    <p className="text-[11px] text-gray-400 mt-2">{formatDateId(r.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="bg-white rounded-3xl border border-gray-200/80 p-6 sm:p-8 space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar src={avatarPreview} name={namaLengkap} size={76} />
                <label className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-[#F7941D] text-white cursor-pointer shadow-xs hover:bg-[#e58412]">
                  <Camera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setAvatarFile(f);
                      setAvatarPreview(URL.createObjectURL(f));
                    }}
                  />
                </label>
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900">Foto Profil</p>
                <p className="text-xs text-gray-500">Klik ikon kamera untuk mengganti foto profil Anda.</p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  value={namaLengkap}
                  onChange={(e) => setNamaLengkap(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Gmail / Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nomor Telepon (SMS OTP)</label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+6281234567890"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Posisi / Peran Saat Ini</label>
                <input
                  type="text"
                  value={posisiSaatIni}
                  onChange={(e) => setPosisiSaatIni(e.target.value)}
                  placeholder="Contoh: Fullstack Developer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Institusi / Kampus</label>
                <input
                  type="text"
                  value={institusi}
                  onChange={(e) => setInstitusi(e.target.value)}
                  placeholder="Contoh: Telkom University"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Lokasi</label>
                <input
                  type="text"
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  placeholder="Contoh: Bandung, Indonesia"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">WhatsApp</label>
                <input
                  type="text"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Bio Singkat</label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ceritakan pengalaman dan minat kolaborasi Anda..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Keahlian (Skill Tags)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Tambah skill lalu tekan Enter (misal: React, Python)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addSkill}
                  className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Tambah
                </button>
              </div>
              {skills.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {skills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                    >
                      {sk}
                      <button type="button" onClick={() => setSkills((prev) => prev.filter((x) => x !== sk))}>
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">GitHub URL</label>
                <input
                  type="text"
                  value={github}
                  onChange={(e) => setGithub(e.target.value)}
                  placeholder="https://github.com/username"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">LinkedIn URL</label>
                <input
                  type="text"
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Website / Portofolio URL</label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://domainanda.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Instagram</label>
                <input
                  type="text"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@username"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  syncForm(user);
                  setTab("overview");
                }}
                className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
