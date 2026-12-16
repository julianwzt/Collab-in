"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { User } from "@/lib/types";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              width?: number;
              locale?: string;
            }
          ) => void;
        };
      };
    };
  }
}

export function GoogleSignInButton({ mode = "signin" }: { mode?: "signin" | "signup" }) {
  const router = useRouter();
  const { setSession } = useAuth();
  const { showSuccess, showError } = useToast();

  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const [clientId, setClientId] = useState<string>(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "");
  const [configLoaded, setConfigLoaded] = useState<boolean>(Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (clientId) return;
    let cancelled = false;
    apiFetch<{ googleClientId?: string }>("/api/v1/auth/config", { skipAuth: true })
      .then((cfg) => {
        if (!cancelled && cfg?.googleClientId) {
          setClientId(cfg.googleClientId);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setConfigLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || typeof window === "undefined") return;

    const initGoogleButton = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !btnContainerRef.current) return;

      gsi.initialize({
        client_id: clientId,
        callback: async (res: { credential?: string }) => {
          if (!res?.credential) {
            showError("Token Google tidak diterima.");
            return;
          }
          setSubmitting(true);
          try {
            const userData = await apiFetch<User>("/api/v1/users/login/google", {
              method: "POST",
              skipAuth: true,
              body: JSON.stringify({ idToken: res.credential }),
            });
            if (userData.token) {
              setSession(userData.token, userData);
            }
            showSuccess(`Berhasil masuk sebagai ${userData.namaLengkap}!`);
            router.push("/marketplace");
          } catch (err) {
            showError(err instanceof ApiError ? err.message : "Gagal masuk dengan Google.");
          } finally {
            setSubmitting(false);
          }
        },
      });

      btnContainerRef.current.innerHTML = "";
      gsi.renderButton(btnContainerRef.current, {
        theme: "outline",
        size: "large",
        text: mode === "signup" ? "signup_with" : "continue_with",
        shape: "pill",
        width: btnContainerRef.current.offsetWidth || 340,
        locale: "id",
      });
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (existingScript) {
      existingScript.addEventListener("load", initGoogleButton);
      return () => existingScript.removeEventListener("load", initGoogleButton);
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogleButton;
    document.body.appendChild(script);

    return () => {
      script.onload = null;
    };
  }, [clientId, mode, router, setSession, showError, showSuccess]);

  if (!configLoaded) {
    return <div className="h-10 w-full rounded-xl bg-gray-100 animate-pulse" />;
  }

  if (!clientId) {
    return (
      <div className="w-full py-2.5 px-4 rounded-xl border border-dashed border-gray-300 bg-gray-50 text-center">
        <p className="text-xs font-semibold text-gray-600">
          Login Google (OAuth2 Tanpa Firebase) siap digunakan
        </p>
        <p className="text-[11px] text-gray-400 mt-0.5">
          Atur <code className="font-mono text-gray-600">GOOGLE_CLIENT_ID</code> &{" "}
          <code className="font-mono text-gray-600">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> di Vercel untuk mengaktifkan tombol Google.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div
        ref={btnContainerRef}
        className={`w-full flex justify-center min-h-[42px] ${submitting ? "opacity-60 pointer-events-none" : ""}`}
      />
    </div>
  );
}
