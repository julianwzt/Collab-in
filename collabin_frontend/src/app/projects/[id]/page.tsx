"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Pencil,
  Star,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { StatusBadge, formatDateId, isProjectFinished } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { CollaboratorUser, CollaborationItem, Project, RatingItem } from "@/lib/types";

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = Number(params.id);
  const router = useRouter();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [collaborators, setCollaborators] = useState<CollaboratorUser[]>([]);
  const [pendingUsers, setPendingUsers] = useState<CollaboratorUser[]>([]);
  const [myStatus, setMyStatus] = useState<CollaborationItem | null>(null);
  const [projectRatings, setProjectRatings] = useState<RatingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [joinRole, setJoinRole] = useState("");
  const [joining, setJoining] = useState(false);

  // Delete confirmation modal
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Rating modal state
  const [ratingTarget, setRatingTarget] = useState<CollaboratorUser | null>(null);
  const [ratingStars, setRatingStars] = useState(0);
  const [ratingReview, setRatingReview] = useState("");
  const [submittingRating, setSubmittingRating] = useState(false);

  const isOwner = Boolean(user && project?.owner && user.userId === project.owner.id);
  const isAcceptedMember = Boolean(
    isOwner || (myStatus && myStatus.status?.toUpperCase() === "ACCEPTED")
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [proj, detail, ratings] = await Promise.all([
        apiFetch<Project>(`/api/v1/projects/${projectId}/view`, { skipAuth: !user }),
        apiFetch<{ collaborators: CollaboratorUser[] }>(`/api/v1/collaboration/detail/project/${projectId}`, {
          skipAuth: !user,
        }),
        apiFetch<RatingItem[]>(`/api/v1/ratings/projects/${projectId}`, { skipAuth: true }),
      ]);
      setProject(proj);
      setCollaborators(detail?.collaborators || []);
      setProjectRatings(ratings || []);

      if (user) {
        if (proj.owner?.id === user.userId) {
          const pend = await apiFetch<{ collaborators: CollaboratorUser[] }>(
            `/api/v1/collaboration/project/${projectId}/pending`
          );
          setPendingUsers(pend?.collaborators || []);
        } else {
          const st = await apiFetch<CollaborationItem | null>(
            `/api/v1/collaboration/project/${projectId}/my-status`
          );
          setMyStatus(st);
        }
      }
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat detail proyek");
    } finally {
      setLoading(false);
    }
  }, [projectId, user, showError]);

  useEffect(() => {
    if (projectId) loadAll();
  }, [projectId, loadAll]);

  const handleJoinProject = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    setJoining(true);
    try {
      await apiFetch(`/api/v1/collaboration/request/${projectId}`, {
        method: "POST",
        body: JSON.stringify({ role: joinRole.trim() || undefined }),
      });
      showSuccess("Permintaan bergabung berhasil dikirim!");
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengirim permintaan bergabung");
    } finally {
      setJoining(false);
    }
  };

  const handleAcceptDecline = async (targetUserId: number, action: "ACCEPT" | "DECLINE") => {
    try {
      await apiFetch("/api/v1/collaboration/action", {
        method: "POST",
        body: JSON.stringify({ projectId, userId: targetUserId, action }),
      });
      showSuccess(action === "ACCEPT" ? "Kolaborator diterima!" : "Permintaan kolaborasi ditolak.");
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memproses aksi");
    }
  };

  const handleCompleteProject = async () => {
    try {
      await apiFetch(`/api/v1/collaboration/project/${projectId}/complete`, { method: "POST" });
      showSuccess("Proyek ditandai selesai! Anda sekarang dapat memberi rating kepada kolaborator.");
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menyelesaikan proyek");
    }
  };

  const handleDeleteProject = async () => {
    setDeleting(true);
    try {
      await apiFetch("/api/v1/delete/projects", {
        method: "DELETE",
        body: JSON.stringify({ projectId }),
      });
      showSuccess("Proyek berhasil dihapus.");
      router.push("/marketplace");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menghapus proyek");
      setDeleting(false);
    }
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTarget) return;
    if (ratingStars < 1 || ratingStars > 5) {
      showError("Rating wajib diisi sebelum disimpan.");
      return;
    }
    setSubmittingRating(true);
    try {
      await apiFetch("/api/v1/ratings", {
        method: "POST",
        body: JSON.stringify({
          projectId,
          ratedUserId: ratingTarget.idPengguna,
          ratingValue: ratingStars,
          review: ratingReview.trim(),
        }),
      });
      showSuccess("Rating berhasil disimpan.");
      setRatingTarget(null);
      setRatingStars(0);
      setRatingReview("");
      await loadAll();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menyimpan rating");
    } finally {
      setSubmittingRating(false);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="max-w-5xl mx-auto h-96 bg-white rounded-3xl border border-gray-200 animate-pulse" />
      </AppShell>
    );
  }

  if (!project) {
    return (
      <AppShell>
        <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <p className="font-bold text-gray-800">Proyek tidak ditemukan</p>
          <Link href="/marketplace" className="inline-block mt-4 text-sm font-semibold text-[#F7941D]">
            Kembali ke Marketplace
          </Link>
        </div>
      </AppShell>
    );
  }

  const finished = isProjectFinished(project.status);

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Marketplace
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {isAcceptedMember && (
              <>
                <Link
                  href={`/messages?projectId=${project.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-[#F7941D] text-xs font-semibold text-gray-700"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#F7941D]" />
                  Chat Tim
                </Link>
                <Link
                  href={`/tasks?projectId=${project.id}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:border-[#F7941D] text-xs font-semibold text-gray-700"
                >
                  <CalendarCheck2 className="w-3.5 h-3.5 text-[#F7941D]" />
                  Tugas
                </Link>
              </>
            )}
            {isOwner && (
              <>
                {!finished && (
                  <button
                    onClick={handleCompleteProject}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Project Selesai
                  </button>
                )}
                <Link
                  href={`/projects/${project.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </Link>
                <button
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus
                </button>
              </>
            )}
          </div>
        </div>

        {/* Cover & Header */}
        <div className="bg-white rounded-3xl border border-gray-200/80 overflow-hidden shadow-xs">
          {project.projectPicture && (
            <div className="h-64 sm:h-80 w-full bg-gray-100 overflow-hidden">
              <img src={project.projectPicture} alt={project.title} className="w-full h-full object-cover" />
            </div>
          )}
          <div className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <StatusBadge status={project.status} />
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                {project.visibility === "PRIVATE" ? "Privat" : "Publik"}
              </span>
              {project.deadline && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500 ml-auto">
                  <Calendar className="w-3.5 h-3.5" />
                  Deadline: {formatDateId(project.deadline)}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">{project.title}</h1>
            <p className="text-sm text-gray-700 mt-3 leading-relaxed whitespace-pre-line">{project.description}</p>

            <div className="flex flex-wrap gap-2 mt-5">
              {project.category.map((c) => (
                <span key={c} className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                  {c}
                </span>
              ))}
              {project.requiredSkills.map((sk) => (
                <span
                  key={sk}
                  className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                >
                  {sk}
                </span>
              ))}
            </div>

            {project.repositoryLink && (
              <div className="mt-5">
                <a
                  href={project.repositoryLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#F7941D] hover:underline"
                >
                  <ExternalLink className="w-4 h-4" />
                  {project.repositoryLink}
                </a>
              </div>
            )}

            {/* Join CTA for non-owners */}
            {!isOwner && !finished && (
              <div className="mt-6 pt-6 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center gap-3">
                {myStatus ? (
                  <div className="inline-flex items-center gap-2 text-sm font-semibold">
                    Status Permintaan Anda: <StatusBadge status={myStatus.status} />
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      value={joinRole}
                      onChange={(e) => setJoinRole(e.target.value)}
                      placeholder="Peran yang diajukan (opsional, misal: Frontend Next.js)"
                      className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                    />
                    <button
                      onClick={handleJoinProject}
                      disabled={joining}
                      className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      {joining ? "Mengirim..." : "Bergabung Project ini"}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Team Members */}
          <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-200/80 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Anggota Tim</h2>

            {project.owner && (
              <Link
                href={`/users/${project.owner.id}`}
                className="flex items-center justify-between p-3.5 rounded-2xl bg-[#FFFBF5] border border-orange-200/70 mb-3 hover:border-[#F7941D] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Avatar src={project.owner.profilePicture} name={project.owner.fullName} size={46} />
                  <div>
                    <p className="text-sm font-bold text-gray-900">{project.owner.fullName}</p>
                    <p className="text-xs text-[#D97706] font-semibold">Project Owner</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-gray-400">Lihat Profil →</span>
              </Link>
            )}

            {collaborators.length === 0 ? (
              <p className="text-sm text-gray-500 py-4">Belum ada kolaborator yang bergabung.</p>
            ) : (
              <div className="divide-y divide-gray-100">
                {collaborators.map((member) => {
                  const alreadyRated = projectRatings.some((r) => r.ratedUserId === member.idPengguna);
                  return (
                    <div key={member.collaborationId} className="py-3.5 flex items-center justify-between gap-3">
                      <Link href={`/users/${member.idPengguna}`} className="flex items-center gap-3 min-w-0">
                        <Avatar src={member.profilePicture} name={member.namaLengkap} size={44} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-gray-900 truncate">{member.namaLengkap}</p>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                              {member.averageRating > 0 ? member.averageRating.toFixed(1) : "Baru"}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 truncate">{member.role}</p>
                        </div>
                      </Link>

                      {isOwner && finished && (
                        alreadyRated ? (
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Sudah Dirating
                          </span>
                        ) : (
                          <button
                            onClick={() => {
                              setRatingTarget(member);
                              setRatingStars(5);
                              setRatingReview("");
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-[#F5C344] hover:bg-[#eab530] text-gray-900 text-xs font-bold cursor-pointer"
                          >
                            Beri Rating
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Requests (Owner only) */}
          <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Permintaan Bergabung</h2>
            {!isOwner ? (
              <p className="text-xs text-gray-500 leading-relaxed">
                Hanya Project Owner yang dapat meninjau dan menyetujui permintaan kolaborasi yang masuk.
              </p>
            ) : pendingUsers.length === 0 ? (
              <p className="text-sm text-gray-500">Tidak ada permintaan menunggu persetujuan.</p>
            ) : (
              <div className="space-y-3">
                {pendingUsers.map((p) => (
                  <div key={p.collaborationId} className="p-3.5 rounded-2xl border border-gray-200 space-y-3">
                    <Link href={`/users/${p.idPengguna}`} className="flex items-center gap-3">
                      <Avatar src={p.profilePicture} name={p.namaLengkap} size={40} />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900 truncate">{p.namaLengkap}</p>
                        <p className="text-xs text-gray-500 truncate">{p.role}</p>
                      </div>
                    </Link>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAcceptDecline(p.idPengguna, "ACCEPT")}
                        className="flex-1 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Terima
                      </button>
                      <button
                        onClick={() => handleAcceptDecline(p.idPengguna, "DECLINE")}
                        className="flex-1 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Tolak
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Project Ratings */}
        {projectRatings.length > 0 && (
          <div className="bg-white rounded-3xl border border-gray-200/80 p-6">
            <h2 className="text-lg font-bold text-gray-900 mb-4">Ulasan Proyek</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {projectRatings.map((r) => (
                <div key={r.ratingId} className="p-4 rounded-2xl border border-gray-200/80 bg-[#F8F9FB]/50">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={r.ratedUserProfilePicture} name={r.ratedUserName} size={34} />
                      <div>
                        <p className="text-xs font-bold text-gray-900">{r.ratedUserName}</p>
                        <p className="text-[11px] text-gray-500">Dinilai oleh {r.ownerName}</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {r.ratingValue}/5
                    </span>
                  </div>
                  {r.review && <p className="text-xs text-gray-700 mt-1">{r.review}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Confirm Delete Modal */}
      {confirmDeleteOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Hapus Proyek Ini?</h3>
            <p className="text-xs text-gray-600 mt-1.5">
              Proyek <span className="font-semibold text-gray-900">{project.title}</span> akan dihapus dan tidak lagi tampil di Marketplace.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteProject}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating Collaborator Modal */}
      {ratingTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-900">Beri Rating Collaborator</h3>
                <p className="text-xs text-gray-500">Berikan penilaian kontribusi pada proyek ini</p>
              </div>
              <button onClick={() => setRatingTarget(null)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 mb-4">
              <Avatar src={ratingTarget.profilePicture} name={ratingTarget.namaLengkap} size={44} />
              <div>
                <p className="text-sm font-bold text-gray-900">{ratingTarget.namaLengkap}</p>
                <p className="text-xs text-gray-500">{ratingTarget.role}</p>
              </div>
            </div>

            <form onSubmit={handleSubmitRating} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">Berikan Rating (1-5)</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setRatingStars(star)}
                      className="p-1 transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-8 h-8 ${
                          star <= ratingStars ? "fill-amber-400 text-amber-400" : "text-gray-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Review (Opsional)</label>
                <textarea
                  rows={3}
                  value={ratingReview}
                  onChange={(e) => setRatingReview(e.target.value)}
                  placeholder="Tuliskan review..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingRating}
                className="w-full py-3 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm"
              >
                {submittingRating ? "Menyimpan..." : "Simpan Rating"}
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
