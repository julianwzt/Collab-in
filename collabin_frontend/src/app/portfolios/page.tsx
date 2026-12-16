"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, ExternalLink, ImagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatDateId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { PortfolioItem } from "@/lib/types";

export default function PortfoliosPage() {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PortfolioItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PortfolioItem | null>(null);

  const loadPortfolios = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
      const data = await apiFetch<PortfolioItem[]>(`/api/v1/portfolio${qs}`);
      setItems(data || []);
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat portofolio");
    } finally {
      setLoading(false);
    }
  }, [user, search, showError]);

  useEffect(() => {
    loadPortfolios();
  }, [loadPortfolios]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setFileUrl("");
    setImageFile(null);
    setPreviewUrl(null);
    setModalOpen(true);
  };

  const openEdit = (item: PortfolioItem) => {
    setEditing(item);
    setTitle(item.title);
    setDescription(item.description || "");
    setFileUrl(item.fileUrl || "");
    setImageFile(null);
    setPreviewUrl(item.image || null);
    setModalOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      showError("Ukuran gambar maksimal 10MB");
      return;
    }
    setImageFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showError("Judul portofolio wajib diisi.");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append(
        "data",
        JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          fileUrl: fileUrl.trim(),
        })
      );
      if (imageFile) {
        fd.append("image", imageFile);
      }

      if (editing) {
        await apiFetch(`/api/v1/edit/portfolio/${editing.portfolioId}`, {
          method: "PATCH",
          body: fd,
        });
        showSuccess("Portofolio berhasil diperbarui!");
      } else {
        await apiFetch("/api/v1/create/portfolio", {
          method: "POST",
          body: fd,
        });
        showSuccess("Portofolio berhasil ditambahkan!");
      }
      setModalOpen(false);
      await loadPortfolios();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menyimpan portofolio");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/v1/portfolio/${deleteTarget.portfolioId}/delete`, { method: "DELETE" });
      showSuccess("Portofolio berhasil dihapus.");
      setDeleteTarget(null);
      await loadPortfolios();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal menghapus portofolio");
    }
  };

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <Briefcase className="w-12 h-12 text-[#F7941D] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Portofolio Karya Anda</h1>
          <p className="text-sm text-gray-500 mt-1 mb-5">
            Masuk untuk menambahkan karya terbaik dan menunjukkannya kepada pemilik proyek di Collab-in.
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
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Portofolio Saya</h1>
            <p className="text-sm text-gray-500">
              Dokumentasikan proyek, desain, atau repositori terbaik Anda agar tampil di profil publik.
            </p>
          </div>
          <button
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Portofolio
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200/80 p-3.5">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari portofolio berdasarkan judul..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 bg-white rounded-2xl border border-gray-200 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center">
            <Briefcase className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="font-bold text-gray-800">Belum ada portofolio</p>
            <p className="text-xs text-gray-500 mt-1 mb-4">
              Tambahkan karya pertama Anda agar Project Owner dapat mengenal kemampuan Anda lebih baik.
            </p>
            <button
              onClick={openCreate}
              className="px-5 py-2.5 rounded-xl bg-[#F7941D] text-white text-xs font-bold"
            >
              + Tambah Portofolio
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((item) => (
              <div
                key={item.portfolioId}
                className="bg-white rounded-2xl border border-gray-200/80 overflow-hidden flex flex-col shadow-xs hover:shadow-md transition-all"
              >
                <div className="h-44 bg-gradient-to-br from-orange-50 to-amber-50 overflow-hidden relative">
                  {item.image ? (
                    <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#F7941D]/30">
                      <Briefcase className="w-12 h-12" />
                    </div>
                  )}
                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    <button
                      onClick={() => openEdit(item)}
                      className="p-2 rounded-xl bg-white/90 hover:bg-white text-gray-700 shadow-xs"
                      title="Edit"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 rounded-xl bg-white/90 hover:bg-red-50 text-red-600 shadow-xs"
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-gray-900 line-clamp-1">{item.title}</h3>
                    <p className="text-xs text-gray-600 mt-1.5 line-clamp-3 leading-relaxed">
                      {item.description || "Tidak ada deskripsi."}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                    <span className="text-gray-400">{formatDateId(item.uploadDate)}</span>
                    {item.fileUrl && (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-[#F7941D] hover:underline"
                      >
                        Lihat Karya
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">
                {editing ? "Edit Portofolio" : "Tambah Portofolio Baru"}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Karya *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Redesign Aplikasi Edukasi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Deskripsi</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ceritakan peran Anda, teknologi yang dipakai, dan dampaknya..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Tautan Karya (GitHub / Figma / Demo)
                </label>
                <input
                  type="url"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="https://github.com/username/project"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Gambar Pratinjau</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 hover:border-[#F7941D] rounded-2xl p-5 cursor-pointer bg-gray-50/50">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="h-36 object-cover rounded-xl mb-2" />
                  ) : (
                    <ImagePlus className="w-7 h-7 text-gray-400 mb-1.5" />
                  )}
                  <span className="text-xs font-semibold text-gray-600">
                    {imageFile ? imageFile.name : "Klik untuk unggah gambar (maks. 10MB)"}
                  </span>
                  <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                </label>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-xs font-bold"
                >
                  {saving ? "Menyimpan..." : "Simpan Portofolio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-gray-900">Hapus Portofolio?</h3>
            <p className="text-xs text-gray-600 mt-1.5">
              Karya <span className="font-semibold text-gray-900">{deleteTarget.title}</span> akan dihapus permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
              >
                Batal
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
