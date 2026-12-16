"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, Smartphone, Sparkles } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { OtpVerificationPanel } from "@/components/OtpVerificationPanel";
import type { OtpChallengeResponse, User } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showSuccess, showError } = useToast();

  const [loginMode, setLoginMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string; form?: string }>({});
  const [otpChallenge, setOtpChallenge] = useState<OtpChallengeResponse | null>(null);

  const isPhoneInput = identifier.trim() !== "" && !identifier.includes("@") && /^[\d+\s\-().]+$/.test(identifier.trim());
  const isDemoInput = identifier.trim().toLowerCase().endsWith("@collabin.dev");

  const validate = () => {
    const next: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) next.identifier = "Gmail atau nomor telepon wajib diisi";
    if (loginMode === "password" && !password.trim()) next.password = "Kata sandi wajib diisi";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const performPasswordLogin = async (loginIdentifier: string, loginPass: string, skipOtp = false) => {
    setSubmitting(true);
    setErrors({});
    try {
      const normalized = loginIdentifier.trim();
      const isDemoAccount = normalized.toLowerCase().endsWith("@collabin.dev");
      const data = await apiFetch<User & Partial<OtpChallengeResponse>>("/api/v1/users/login", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          identifier: normalized,
          password: loginPass,
          requireOtp: !(skipOtp || isDemoAccount),
        }),
      });

      if (data.requiresOtp) {
        setOtpChallenge(data as OtpChallengeResponse);
        showSuccess(`Kode OTP dikirim ke ${data.targetMasked}`);
        return;
      }

      if (data.token) {
        setSession(data.token, data);
        showSuccess(`Selamat datang, ${data.namaLengkap}!`);
        router.push("/marketplace");
        return;
      }

      throw new ApiError("Respons login tidak valid.", 500);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Email/nomor telepon atau kata sandi salah.";
      if (msg.toLowerCase().includes("akun")) {
        setErrors({ identifier: msg });
      } else if (msg.toLowerCase().includes("kata sandi") || msg.toLowerCase().includes("password")) {
        setErrors({ password: msg });
      } else {
        setErrors({ form: msg });
      }
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const performOtpRequest = async (loginIdentifier: string) => {
    if (loginIdentifier.trim().toLowerCase().endsWith("@collabin.dev")) {
      const msg = "Akun demo @collabin.dev login langsung tanpa OTP. Gunakan mode Kata Sandi atau tombol Masuk Cepat Akun Demo.";
      setErrors({ identifier: msg });
      showError(msg);
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const data = await apiFetch<OtpChallengeResponse>("/api/v1/users/otp/send", {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          identifier: loginIdentifier.trim(),
          purpose: "login",
        }),
      });
      setOtpChallenge(data);
      showSuccess(`Kode OTP dikirim ke ${data.targetMasked}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Gagal mengirim kode OTP.";
      setErrors({ form: msg });
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    if (loginMode === "password") {
      await performPasswordLogin(identifier, password);
    } else {
      await performOtpRequest(identifier);
    }
  };

  const handleDemoLogin = async () => {
    setLoginMode("password");
    setIdentifier("dimas@collabin.dev");
    setPassword("password123");
    await performPasswordLogin("dimas@collabin.dev", "password123", true);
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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#FFFBF5] via-white to-[#F3F5F9] p-4 py-8">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200/80 shadow-sm p-7 sm:p-9">
        <div className="flex flex-col items-center text-center mb-6">
          <Link href="/" className="mb-4 inline-flex items-center gap-3">
            <img src="/images/collabin_icon.png" alt="Collab-in" className="w-11 h-11 rounded-xl object-contain" />
            <span className="text-2xl font-extrabold tracking-tight text-gray-900">
              Collab<span className="text-[#F7941D]">-in</span>
            </span>
          </Link>
          <h1 className="text-2xl font-bold text-gray-900">Selamat Datang</h1>
          <p className="text-sm text-gray-500 mt-1">Masuk dengan Google, Gmail, atau Nomor Telepon</p>
        </div>

        {/* Google Sign-In (No Firebase) */}
        <div className="mb-5">
          <GoogleSignInButton mode="signin" />
        </div>

        <div className="relative flex items-center justify-center mb-5">
          <div className="border-t border-gray-200 w-full" />
          <span className="bg-white px-3 text-[11px] font-semibold text-gray-400 uppercase tracking-wider shrink-0">
            atau verifikasi otp
          </span>
          <div className="border-t border-gray-200 w-full" />
        </div>

        {/* Login Mode Toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-gray-100 mb-4">
          <button
            type="button"
            onClick={() => {
              setLoginMode("password");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              loginMode === "password" ? "bg-white text-gray-900 shadow-2xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            Password + OTP
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode("otp");
              setErrors({});
            }}
            className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              loginMode === "otp" ? "bg-white text-[#D97706] shadow-2xs" : "text-gray-500 hover:text-gray-800"
            }`}
          >
            OTP Instan (WA / Gmail)
          </button>
        </div>

        {errors.form && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errors.form}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Gmail atau Nomor Telepon
            </label>
            <div className="relative">
              {isPhoneInput ? (
                <Smartphone className="w-4.5 h-4.5 text-[#F7941D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              ) : (
                <Mail className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              )}
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nama@gmail.com atau 081234567890"
                className={`w-full pl-11 pr-4 py-3 rounded-xl border text-sm bg-gray-50/70 focus:bg-white focus:outline-none transition-all ${
                  errors.identifier ? "border-red-400 focus:border-red-500" : "border-gray-200 focus:border-[#F7941D]"
                }`}
              />
            </div>
            {errors.identifier && <p className="text-xs text-red-600 mt-1">{errors.identifier}</p>}
          </div>

          {loginMode === "password" ? (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-gray-700">Kata Sandi</label>
                <Link href="/forgot-password" className="text-xs font-semibold text-[#F7941D] hover:underline">
                  Lupa Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4.5 h-4.5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className={`w-full pl-11 pr-11 py-3 rounded-xl border text-sm bg-gray-50/70 focus:bg-white focus:outline-none transition-all ${
                    errors.password ? "border-red-400 focus:border-red-500" : "border-gray-200 focus:border-[#F7941D]"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showPass ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#FFFBF5] border border-orange-200/70 flex items-start gap-2.5 text-xs text-gray-600">
              <ShieldCheck className="w-4 h-4 text-[#F7941D] shrink-0 mt-0.5" />
              <span>
                Kode OTP 6 digit akan dikirim ke{" "}
                <strong className="text-gray-800">{isPhoneInput ? "WhatsApp / SMS nomor telepon" : "Gmail (SMTP)"}</strong> Anda
                untuk masuk tanpa password.
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-[#F5C344] hover:bg-[#eab530] disabled:opacity-60 text-gray-900 font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer"
          >
            {submitting
              ? isDemoInput
                ? "Masuk..."
                : "Mengirim OTP..."
              : loginMode === "password"
              ? isDemoInput
                ? "Masuk Akun Demo (Tanpa OTP)"
                : "Masuk & Kirim OTP"
              : "Kirim Kode OTP"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-4">
          <button
            type="button"
            disabled={submitting}
            onClick={handleDemoLogin}
            className="w-full py-2.5 px-4 rounded-xl border border-orange-200 bg-[#FFF1E0]/70 hover:bg-[#FFF1E0] text-[#D97706] font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Masuk Cepat Akun Demo (Tanpa OTP)
          </button>
        </div>

        <p className="text-center text-sm text-gray-500 mt-6">
          Belum punya akun?{" "}
          <Link href="/register" className="font-bold text-[#F7941D] hover:underline">
            Daftar
          </Link>
        </p>
      </div>
    </div>
  );
}
