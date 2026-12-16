"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/context/ToastContext";

export default function ForgotPasswordPage() {
  const { showSuccess, showError } = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [devResetToken, setDevResetToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      showError("Email wajib diisi");
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ email: string; resetToken?: string }>("/api/v1/users/forgot-password", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({ email: email.trim() }),
      });
      if (data.resetToken) {
        setDevResetToken(data.resetToken);
      }
      showSuccess("Instruksi reset password telah dikirim ke email Anda.");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengirim email reset.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/80 shadow-sm p-8">
        <Link href="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 mb-6">
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Masuk
        </Link>

        <div className="text-center mb-6">
          <img
            src="/images/reset_password_ilustration.png"
            alt="Lupa Password"
            className="h-36 mx-auto object-contain mb-4"
          />
          <h1 className="text-2xl font-bold text-gray-900">Lupa Password?</h1>
          <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
            Masukkan alamat email Anda dan kami akan mengirimkan instruksi untuk mengatur ulang kata sandi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Mail className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white font-bold text-sm transition-colors"
          >
            {submitting ? "Mengirim..." : "Kirim Email"}
          </button>
        </form>

        {devResetToken && (
          <div className="mt-5 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
            <p className="font-bold text-amber-800 mb-1">Mode Pengembangan (Tanpa SMTP)</p>
            <Link
              href={`/reset-password?token=${encodeURIComponent(devResetToken)}`}
              className="inline-block mt-1 font-bold text-[#F7941D] underline"
            >
              Klik di sini untuk Reset Password Sekarang
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
