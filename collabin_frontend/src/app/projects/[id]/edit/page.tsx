"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Globe, ImagePlus, Lock, Plus, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import type { Project } from "@/lib/types";

const PRESET_CATEGORIES = [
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

export default function EditProjectPage() {
  const params = useParams();
  const projectId = Number(params.id);
  const router = useRouter();
  const { showSuccess, showError } = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [visibility, setVisibility] = useState<"PUBLIC" | "PRIVATE">("PUBLIC");
  const [repositoryLink, setRepositoryLink] = useState("");
  const [deadline, setDeadline] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch<Project>(`/api/v1/projects/${projectId}/view`)
      .then((p) => {
        setTitle(p.title);
        setDescription(p.description);
        setStatus(p.status);
        setVisibility(p.visibility || "PUBLIC");
        setRepositoryLink(p.repositoryLink || "");
        setCategories(p.category || []);
        setRequiredSkills(p.requiredSkills || []);
        setPreviewUrl(p.projectPicture || null);
        if (p.deadline) {
          const d = new Date(p.deadline);
          if (!Number.isNaN(d.getTime())) {
            setDeadline(new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
          }
        }
      })
      .catch((err) => showError(err instanceof ApiError ? err.message : "Gagal memuat proyek"))
      .finally(() => setLoading(false));
  }, [projectId, showError]);

  const toggleCategory = (cat: string) => {
    setCategories((prev) => (prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]));
  };

  const addSkill = () => {
    const val = skillInput.trim();
    if (!val) return;
    if (!requiredSkills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setRequiredSkills((prev) => [...prev, val]);
    }
    setSkillInput("");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      showError("Ukuran gambar maksimal adalah 10MB");
      return;
    }
    setImageFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      showError("Judul dan deskripsi proyek wajib diisi");
      return;
    }
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append(
        "data",
        JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          status,
          visibility,
          repositoryLink: repositoryLink.trim(),
          category: categories,
          requiredSkills,
          deadline: deadline ? new Date(deadline).toISOString() : null,
        })
      );
      if (imageFile) {
        formData.append("pictureProject", imageFile);
      }

      await apiFetch(`/api/v1/projects/${projectId}`, {
        method: "PATCH",
        body: formData,
      });
      showSuccess("Proyek berhasil diperbarui.");
      router.push(`/projects/${projectId}`);
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memperbarui proyek");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto">
        <Link
          href={`/projects/${projectId}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Detail Project
        </Link>

        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-xs p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">Edit Project</h1>
          <p className="text-sm text-gray-500 mb-6">Perbarui informasi, status, dan kebutuhan skill proyek Anda.</p>

          {loading ? (
            <div className="h-64 animate-pulse bg-gray-100 rounded-2xl" />
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Judul Project *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Deskripsi *</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-2">Kategori</label>
                <div className="flex flex-wrap gap-2">
                  {PRESET_CATEGORIES.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        type="button"
                        key={cat}
                        onClick={() => toggleCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? "bg-[#F7941D] text-white border-[#F7941D]"
                            : "bg-gray-50 text-gray-600 border-gray-200 hover:border-orange-300"
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Skill yang Dibutuhkan</label>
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
                    placeholder="Contoh: Next.js, Django, Figma"
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm"
                  />
                  <button
                    type="button"
                    onClick={addSkill}
                    className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Skill
                  </button>
                </div>
                {requiredSkills.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2.5">
                    {requiredSkills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1E0] text-[#D97706] border border-orange-200"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => setRequiredSkills((prev) => prev.filter((x) => x !== sk))}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Visibilitas</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibility("PUBLIC")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        visibility === "PUBLIC"
                          ? "bg-[#FFF1E0] border-[#F7941D] text-[#D97706]"
                          : "bg-gray-50 border-gray-200 text-gray-600"
                      }`}
                    >
                      <Globe className="w-3.5 h-3.5" /> Public
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibility("PRIVATE")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                        visibility === "PRIVATE"
                          ? "bg-slate-900 border-slate-900 text-white"
                          : "bg-gray-50 border-gray-200 text-gray-600"
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" /> Private
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Status Proyek</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-sm focus:border-[#F7941D] focus:outline-none"
                  >
                    <option value="NOT OPEN">Belum Dimulai</option>
                    <option value="OPEN">Sedang Berjalan</option>
                    <option value="HOLD">Ditunda</option>
                    <option value="COMPLETED">Selesai</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tenggat Waktu</label>
                  <input
                    type="datetime-local"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Repository Link</label>
                <input
                  type="url"
                  value={repositoryLink}
                  onChange={(e) => setRepositoryLink(e.target.value)}
                  placeholder="https://github.com/username/repo"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:border-[#F7941D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">Gambar Sampul Proyek</label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-200 hover:border-[#F7941D] rounded-2xl p-6 cursor-pointer transition-colors bg-gray-50/50">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="h-44 object-cover rounded-xl mb-2" />
                  ) : (
                    <ImagePlus className="w-8 h-8 text-gray-400 mb-2" />
                  )}
                  <span className="text-xs font-semibold text-gray-600">
                    {imageFile ? imageFile.name : "Klik untuk mengganti gambar sampul (maks. 10MB)"}
                  </span>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-3">
                <Link
                  href={`/projects/${projectId}`}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Batal
                </Link>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </AppShell>
  );
}
