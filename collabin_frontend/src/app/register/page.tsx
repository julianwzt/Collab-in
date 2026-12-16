"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AtSign, Eye, EyeOff, Lock, Mail, ShieldCheck, Smartphone, User as UserIcon } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { OtpVerificationPanel } from "@/components/OtpVerificationPanel";
import type { OtpChallengeResponse } from "@/lib/types";

export default function RegisterPage() {
  const { showSuccess, showError } = useToast();

  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [namaLengkap, setNamaLengkap] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeResponse | null>(null);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!namaLengkap.trim()) next.namaLengkap = "Nama lengkap wajib diisi";

    if (channel === "email") {
      if (!email.trim()) next.email = "Alamat Gmail / email wajib diisi";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = "Format email tidak valid";
    } else {
      const digits = phoneNumber.replace(/\D/g, "");
      if (!phoneNumber.trim()) next.phoneNumber = "Nomor telepon wajib diisi";
      else if (digits.length < 9 || digits.length > 15) next.phoneNumber = "Nomor telepon harus 9–15 digit";
    }

    if (password && password.length < 6) {
      next.password = "Kata sandi minimal 6 karakter";
    }
    if (password && confirmPassword !== password) {
      next.confirmPassword = "Konfirmasi kata sandi tidak cocok";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = await apiFetch<OtpChallengeResponse>("/api/v1/users/register", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          namaLengkap: namaLengkap.trim(),
          username: username.trim() || undefined,
          email: channel === "email" ? email.trim() : email.trim() || undefined,
          phoneNumber: channel === "sms" ? phoneNumber.trim() : phoneNumber.trim() || undefined,
          password: password || undefined,
          requireOtp: true,
          otpChannel: channel,
        }),
      });
      setOtpChallenge(payload);
      showSuccess(`Kode OTP verifikasi dikirim ke ${payload.targetMasked}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal mendaftar. Silakan coba lagi.";
      setErrors({ form: msg });
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (otpChallenge) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#FFFBF5] via-white to-[#F3F5F9] p-4">
        <OtpVerificationPanel
          challenge={otpChallenge}
          onUpdateChallenge={setOtpChallenge}
          onBack={() => setOtpChallenge(null)}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#FFFBF5] via-white to-[#F3F5F9] p-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/80 shadow-sm p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <Link href="/" className="mb-4 inline-flex items-center gap-3">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-11 h-11 rounded-xl object-contain" />
            <span className="text-2xl font-extrabold tracking-tight text-gray-900">
              Collab<span className="text-[#F7941D]">-in</span>
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Daftar Sekarang</h1>
          <p className="text-sm text-gray-500 mt-1">Gunakan Google, Gmail (OTP SMTP), atau Nomor HP (WhatsApp / SMS)</p>
        </div>

        {/* Google Sign-Up (No Firebase) */}
        <div className="mb-5">
          <GoogleSignInButton mode="signup" />
        </div>

        <div className="relative flex items-center justify-center mb-5">
          <div className="border-t border-gray-200 w-full" />
          <span className="bg-white px-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider shrink-0">
            atau daftar dengan otp
          </span>
          <div className="border-t border-gray-200 w-full" />
        </div>

        {/* Channel Switcher */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 mb-4">
          <button
            type="button"
            onClick={() => {
              setChannel("email");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              channel === "email" ? "bg-white text-[#D97706] shadow-2xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            Gmail (SMTP)
          </button>
          <button
            type="button"
            onClick={() => {
              setChannel("sms");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              channel === "sms" ? "bg-white text-[#D97706] shadow-2xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            WhatsApp / SMS
          </button>
        </div>

        {errors.form && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errors.form}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Lengkap *</label>
            <div className="relative">
              <UserIcon className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                placeholder="Masukkan nama lengkap"
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
              />
            </div>
            {errors.namaLengkap && <p className="text-xs text-red-600 mt-1">{errors.namaLengkap}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Username (opsional)</label>
            <div className="relative">
              <AtSign className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: dimas_dev"
                className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
              />
            </div>
          </div>

          {channel === "email" ? (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Alamat Gmail / Email *</label>
              <div className="relative">
                <Mail className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
                />
              </div>
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Nomor HP (WhatsApp / SMS OTP) *</label>
              <div className="relative">
                <Smartphone className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="081234567890 atau +6281234567890"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
                />
              </div>
              {errors.phoneNumber && <p className="text-xs text-red-600 mt-1">{errors.phoneNumber}</p>}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Kata Sandi <span className="text-gray-400 font-normal">(opsional, min. 6 karakter)</span>
            </label>
            <div className="relative">
              <Lock className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kosongkan jika ingin login via OTP saja"
                className="w-full pl-11 pr-11 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              >
                {showPass ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
              </button>
            </div>
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
          </div>

          {password && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Konfirmasi Kata Sandi</label>
              <div className="relative">
                <Lock className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
                />
              </div>
              {errors.confirmPassword && <p className="text-xs text-red-600 mt-1">{errors.confirmPassword}</p>}
            </div>
          )}

          <div className="p-3 rounded-xl bg-[#FFFBF5] border border-orange-200/70 flex items-start gap-2 text-[11px] text-gray-600">
            <ShieldCheck className="w-4 h-4 text-[#F7941D] shrink-0 mt-0.5" />
            <span>
              Setelah menekan Daftar, kode OTP 6 digit akan dikirimkan ke{" "}
              <strong className="text-gray-800">{channel === "email" ? "Gmail (SMTP)" : "WhatsApp / SMS nomor telepon"}</strong> Anda.
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 mt-1 rounded-xl bg-[#F5C344] hover:bg-[#eab530] disabled:opacity-60 text-gray-900 font-bold text-sm transition-colors shadow-xs cursor-pointer"
          >
            {submitting ? "Mengirim OTP..." : "Daftar & Kirim OTP"}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-6">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-bold text-[#F7941D] hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
