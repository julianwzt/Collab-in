"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();

  const token = searchParams.get("token") || "";
  const isTokenReset = Boolean(token);

  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      showError("Kata sandi baru minimal 6 karakter");
      return;
    }

    setSubmitting(true);
    try {
      if (isTokenReset) {
        await apiFetch("/api/v1/users/reset-password", {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({ token, newPassword }),
        });
        showSuccess("Password berhasil direset. Silakan masuk.");
        router.push("/login");
      } else {
        await apiFetch("/api/v1/users/change-password", {
          method: "POST",
          body: JSON.stringify({ oldPassword, newPassword }),
        });
        showSuccess("Password berhasil diperbarui.");
        router.push("/profile");
      }
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengubah password");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/80 shadow-sm p-8">
        <Link
          href={user ? "/profile" : "/login"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </Link>

        <div className="text-center mb-6">
          <img
            src="/images/reset_password_ilustration.png"
            alt="Reset Password"
            className="h-32 mx-auto object-contain mb-4"
          />
          <h1 className="text-2xl font-bold text-gray-900">Reset Password</h1>
          <p className="text-xs text-gray-500 mt-1.5">
            {isTokenReset
              ? "Masukkan password baru untuk mengatur ulang kata sandi Anda."
              : "Masukkan password lama dan password baru untuk mengatur ulang kata sandi Anda."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isTokenReset && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password Lama</label>
              <div className="relative">
                <Lock className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showOld ? "text" : "password"}
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Masukkan password lama"
                  className="w-full pl-11 pr-11 py-3 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowOld((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showOld ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Password Baru</label>
            <div className="relative">
              <Lock className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showNew ? "text" : "password"}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Masukkan password baru"
                className="w-full pl-11 pr-11 py-3 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showNew ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm transition-colors"
          >
            {submitting ? "Menyimpan..." : "Reset Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Memuat...</div>}>
      <ResetPasswordContent />
    </Suspense>
  );
}
