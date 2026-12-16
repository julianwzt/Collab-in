"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  MapPin,
  Send,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { formatDateId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { PortfolioItem, Project, User, UserRatingSummary } from "@/lib/types";

export default function PublicUserProfilePage() {
  const params = useParams();
  const targetUserId = Number(params.id);
  const { user: currentUser } = useAuth();
  const { showSuccess, showError } = useToast();

  const [profile, setProfile] = useState<User | null>(null);
  const [portfolios, setPortfolios] = useState<PortfolioItem[]>([]);
  const [ratingSummary, setRatingSummary] = useState<UserRatingSummary | null>(null);
  const [myProjects, setMyProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  const [recModalOpen, setRecModalOpen] = useState(false);
  const [recProjectId, setRecProjectId] = useState("");
  const [recMessage, setRecMessage] = useState("");
  const [sendingRec, setSendingRec] = useState(false);

  useEffect(() => {
    if (!targetUserId) return;
    setLoading(true);
    const promises: Promise<unknown>[] = [
      apiFetch<UserRatingSummary>(`/api/v1/ratings/users/${targetUserId}`, { skipAuth: true }),
      apiFetch<PortfolioItem[]>(`/api/v1/portfolio/${targetUserId}`, { skipAuth: true }),
    ];
    if (currentUser) {
      promises.push(apiFetch<User>(`/api/v1/users/${targetUserId}`));
      promises.push(apiFetch<Project[]>("/api/v1/users/projects"));
    }

    Promise.all(promises)
      .then((res) => {
        const rat = res[0] as UserRatingSummary;
        const port = res[1] as PortfolioItem[];
        setRatingSummary(rat || null);
        setPortfolios(port || []);
        if (currentUser) {
          setProfile((res[2] as User) || null);
          const projs = (res[3] as Project[]) || [];
          setMyProjects(projs);
          if (projs.length > 0) setRecProjectId(String(projs[0].id));
        }
      })
      .catch((err) => {
        showError(err instanceof ApiError ? err.message : "Gagal memuat profil pengguna");
      })
      .finally(() => setLoading(false));
  }, [targetUserId, currentUser, showError]);

  const handleSendRecommendation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recProjectId) {
      showError("Pilih proyek terlebih dahulu");
      return;
    }
    setSendingRec(true);
    try {
      await apiFetch("/api/v1/recommendations", {
        method: "POST",
        body: JSON.stringify({
          toUserId: targetUserId,
          projectId: Number(recProjectId),
          message: recMessage.trim(),
        }),
      });
      showSuccess("Rekomendasi proyek berhasil dikirim!");
      setRecModalOpen(false);
      setRecMessage("");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengirim rekomendasi");
    } finally {
      setSendingRec(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-5xl mx-auto h-80 bg-white rounded-3xl border border-gray-200 animate-pulse" />
      </AppShell>
    );
  }

  const displayName = profile?.namaLengkap || ratingSummary?.namaLengkap || "Pengguna Collab-in";
  const displayAvatar = profile?.profilePicture || ratingSummary?.profilePicture || null;
  const isSelf = currentUser?.userId === targetUserId;

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </Link>

        {/* Header */}
        <div className="bg-white rounded-3xl border border-gray-200/80 overflow-hidden shadow-xs">
          <div className="h-28 bg-gradient-to-r from-[#FFF1E0] via-[#FFE6C7] to-[#FFF8EE]" />
          <div className="px-6 pb-6 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <Avatar src={displayAvatar} name={displayName} size={88} className="ring-4 ring-white shadow-sm" />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-extrabold text-gray-900">{displayName}</h1>
                  {ratingSummary && ratingSummary.totalRatings > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-xs font-bold text-amber-700">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {ratingSummary.averageRating.toFixed(1)} ({ratingSummary.totalRatings} ulasan)
                    </span>
                  )}
                </div>
                {profile && (
                  <p className="text-xs font-medium text-gray-500">
                    @{profile.username} • {profile.posisiSaatIni || "Kolaborator"}
                  </p>
                )}
              </div>
            </div>

            {currentUser && !isSelf && myProjects.length > 0 && (
              <button
                onClick={() => setRecModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Rekomendasikan ke Proyek
              </button>
            )}
          </div>
        </div>

        {!currentUser && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-900 font-medium">
              Masuk ke akun Collab-in untuk melihat detail kontak, keahlian lengkap, atau merekomendasikan pengguna ini ke proyek Anda.
            </p>
            <Link href="/login" className="px-4 py-2 rounded-xl bg-[#F5C344] text-gray-900 text-xs font-bold shrink-0">
              Masuk
            </Link>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {profile && (
              <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
                <h2 className="text-base font-bold text-gray-900 mb-2">Tentang</h2>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                  {profile.bio || "Pengguna belum menambahkan bio."}
                </p>

                {profile.keahlian && profile.keahlian.length > 0 && (
                  <>
                    <h3 className="text-sm font-bold text-gray-900 mt-5 mb-2.5">Keahlian</h3>
                    <div className="flex flex-wrap gap-2">
                      {profile.keahlian.map((sk) => (
                        <span
                          key={sk}
                          className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Portfolios */}
            <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
              <h2 className="text-base font-bold text-gray-900 mb-4 inline-flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#F7941D]" />
                Portofolio ({portfolios.length})
              </h2>
              {portfolios.length === 0 ? (
                <p className="text-xs text-gray-500">Belum ada karya portofolio.</p>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {portfolios.map((p) => (
                    <div key={p.portfolioId} className="rounded-2xl border border-gray-200/80 overflow-hidden flex flex-col">
                      {p.image && <img src={p.image} alt={p.title} className="h-32 w-full object-cover" />}
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-sm font-bold text-gray-900">{p.title}</p>
                          <p className="text-xs text-gray-600 mt-1 line-clamp-2">{p.description}</p>
                        </div>
                        {p.fileUrl && (
                          <a
                            href={p.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#F7941D] mt-3 hover:underline"
                          >
                            Lihat Karya <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Ratings */}
            <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
              <h2 className="text-base font-bold text-gray-900 mb-4">Ulasan Kolaborasi</h2>
              {!ratingSummary || ratingSummary.ratings.length === 0 ? (
                <p className="text-xs text-gray-500">Belum ada ulasan dari Project Owner.</p>
              ) : (
                <div className="space-y-3">
                  {ratingSummary.ratings.map((r) => (
                    <div key={r.ratingId} className="p-4 rounded-2xl border border-gray-200/80 bg-[#F8F9FB]/50">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Avatar src={r.ownerProfilePicture} name={r.ownerName} size={32} />
                          <div>
                            <p className="text-xs font-bold text-gray-900">{r.ownerName}</p>
                            <p className="text-[11px] text-gray-500">{r.projectTitle}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {r.ratingValue}/5
                        </span>
                      </div>
                      {r.review && <p className="text-xs text-gray-700 mt-2">{r.review}</p>}
                      <p className="text-[10px] text-gray-400 mt-1.5">{formatDateId(r.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Info Sidebar */}
          {profile && (
            <div className="bg-white rounded-3xl border border-gray-200/80 p-6 space-y-4 h-fit">
              <h2 className="text-base font-bold text-gray-900">Informasi</h2>
              <div className="space-y-3 text-xs text-gray-700">
                {profile.institusi && (
                  <div className="flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{profile.institusi}</span>
                  </div>
                )}
                {profile.lokasi && (
                  <div className="flex items-center gap-2.5">
                    <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                    <span>{profile.lokasi}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-2.5 text-xs">
                {profile.github && (
                  <a
                    href={profile.github.startsWith("http") ? profile.github : `https://github.com/${profile.github}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Github className="w-4 h-4" /> GitHub
                  </a>
                )}
                {profile.linkedin && (
                  <a
                    href={profile.linkedin.startsWith("http") ? profile.linkedin : `https://linkedin.com/in/${profile.linkedin}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Linkedin className="w-4 h-4" /> LinkedIn
                  </a>
                )}
                {profile.website && (
                  <a
                    href={profile.website.startsWith("http") ? profile.website : `https://${profile.website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 text-gray-700 hover:text-[#F7941D]"
                  >
                    <Globe className="w-4 h-4" /> Website
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recommend Modal */}
      {recModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Rekomendasikan ke Proyek</h3>
              <button onClick={() => setRecModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSendRecommendation} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Pilih Proyek</label>
                <select
                  value={recProjectId}
                  onChange={(e) => setRecProjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:border-[#F7941D] focus:outline-none"
                >
                  {myProjects.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Pesan Ajakan (Opsional)</label>
                <textarea
                  rows={3}
                  value={recMessage}
                  onChange={(e) => setRecMessage(e.target.value)}
                  placeholder={`Ajak ${displayName} bergabung ke tim proyek ini...`}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRecModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={sendingRec}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  {sendingRec ? "Mengirim..." : "Kirim Rekomendasi"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
