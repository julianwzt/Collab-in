"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { User } from "@/lib/types";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "success" | "error">(token ? "loading" : "error");
  const [message, setMessage] = useState(
    token ? "Memverifikasi akun Anda..." : "Token verifikasi tidak ditemukan."
  );

  useEffect(() => {
    if (!token) return;
    apiFetch<User>("/api/v1/users/verify-email", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({ token }),
    })
      .then((user) => {
        if (user.token) setSession(user.token, user);
        setStatus("success");
        setMessage("Akun Anda berhasil diverifikasi! Mengalihkan ke Marketplace...");
        setTimeout(() => router.push("/marketplace"), 1500);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(err instanceof ApiError ? err.message : "Token verifikasi tidak valid.");
      });
  }, [token, router, setSession]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FB] p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-gray-200 p-8 text-center shadow-sm">
        {status === "loading" && <Loader2 className="w-12 h-12 text-[#F7941D] animate-spin mx-auto mb-4" />}
        {status === "success" && <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />}
        {status === "error" && <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />}
        <h1 className="text-xl font-bold text-gray-900">Verifikasi Email</h1>
        <p className="text-sm text-gray-600 mt-2">{message}</p>
        <Link
          href="/login"
          className="mt-6 inline-block px-6 py-2.5 rounded-xl bg-[#F5C344] text-gray-900 font-bold text-sm"
        >
          Ke Halaman Login
        </Link>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Memuat...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
