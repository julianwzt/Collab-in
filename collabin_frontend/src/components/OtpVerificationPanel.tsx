"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, Mail, RefreshCw, ShieldCheck, Smartphone } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { OtpChallengeResponse, User } from "@/lib/types";

interface OtpVerificationPanelProps {
  challenge: OtpChallengeResponse;
  onUpdateChallenge: (next: OtpChallengeResponse) => void;
  onBack: () => void;
}

export function OtpVerificationPanel({ challenge, onUpdateChallenge, onBack }: OtpVerificationPanelProps) {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showSuccess, showError } = useToast();

  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(45);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.trim();
    if (code.length < 6) {
      showError("Masukkan 6 digit kode OTP");
      return;
    }

    setVerifying(true);
    try {
      const userData = await apiFetch<User>("/api/v1/users/verify-otp", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          identifier: challenge.identifier,
          otp: code,
        }),
      });
      if (userData.token) {
        setSession(userData.token, userData);
      }
      showSuccess("Verifikasi OTP berhasil! Selamat datang di Collab-in.");
      router.push("/marketplace");
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Kode OTP tidak valid.");
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      const next = await apiFetch<OtpChallengeResponse>("/api/v1/users/otp/send", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          identifier: challenge.identifier,
          channel: challenge.channel,
          purpose: challenge.purpose,
        }),
      });
      onUpdateChallenge(next);
      setCooldown(45);
      showSuccess(`Kode OTP baru dikirim ke ${next.targetMasked}`);
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengirim ulang OTP.");
    } finally {
      setResending(false);
    }
  };

  const isEmail = challenge.channel === "email";

  return (
    <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/80 shadow-sm p-7 sm:p-9">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-900 mb-5 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Kembali
      </button>

      <div className="text-center mb-6">
        <div className="w-14 h-14 rounded-2xl bg-[#FFF1E0] text-[#F7941D] flex items-center justify-center mx-auto mb-4 border border-orange-200">
          {isEmail ? <Mail className="w-7 h-7" /> : <Smartphone className="w-7 h-7" />}
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold mb-2">
          <ShieldCheck className="w-3.5 h-3.5 text-[#F7941D]" />
          Verifikasi OTP via {isEmail ? "Gmail SMTP" : "WhatsApp / SMS"}
        </span>

        <h1 className="text-2xl font-bold text-gray-900">Masukkan Kode OTP</h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-1.5 leading-relaxed">
          Kami telah mengirimkan 6 digit kode verifikasi ke{" "}
          <span className="font-bold text-gray-900">{challenge.targetMasked}</span>. Berlaku selama{" "}
          {challenge.expiresInMinutes} menit.
        </p>
      </div>

      {challenge.otpPreview && (
        <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs">
          <p className="font-bold text-amber-900">Mode Pengujian Lokal (SMTP/SMS Gateway Belum Diisi)</p>
          <div className="flex items-center justify-between gap-2 mt-2">
            <span className="font-mono text-base font-extrabold tracking-widest text-[#D97706]">
              {challenge.otpPreview}
            </span>
            <button
              type="button"
              onClick={() => setOtp(challenge.otpPreview || "")}
              className="px-3 py-1.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] text-white text-[11px] font-bold cursor-pointer"
            >
              Isi Otomatis
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1.5">Kode OTP (6 Digit)</label>
          <div className="relative">
            <KeyRound className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="••••••"
              className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-center text-lg font-extrabold tracking-[0.45em] bg-gray-50/70 focus:bg-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={verifying || otp.length < 6}
          className="w-full py-3.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] disabled:opacity-60 text-white font-bold text-sm transition-colors shadow-xs cursor-pointer"
        >
          {verifying ? "Memverifikasi..." : "Verifikasi & Lanjutkan"}
        </button>
      </form>

      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F7941D] disabled:text-gray-400 hover:underline cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${resending ? "animate-spin" : ""}`} />
          {cooldown > 0 ? `Kirim ulang OTP (${cooldown}d)` : "Kirim ulang kode OTP"}
        </button>
      </div>
    </div>
  );
}
