"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, MessageSquare, Send, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Avatar } from "@/components/Avatar";
import { formatDateTimeId } from "@/components/StatusBadge";
import { apiFetch, ApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import type { ChatMessageItem, ConversationItem } from "@/lib/types";

function MessagesPageContent() {
  const searchParams = useSearchParams();
  const initialProjectId = Number(searchParams.get("projectId") || 0);
  const { user } = useAuth();
  const { showError } = useToast();

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number>(initialProjectId || 0);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loadingConvos, setLoadingConvos] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = useCallback(async () => {
    if (!user) {
      setLoadingConvos(false);
      return;
    }
    try {
      const data = await apiFetch<ConversationItem[]>("/api/v1/messages/conversations");
      setConversations(data || []);
      if (!selectedProjectId && data && data.length > 0) {
        setSelectedProjectId(data[0].projectId);
      }
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal memuat daftar percakapan");
    } finally {
      setLoadingConvos(false);
    }
  }, [user, selectedProjectId, showError]);

  const loadMessages = useCallback(
    async (pid: number, silent = false) => {
      if (!user || !pid) return;
      if (!silent) setLoadingMsgs(true);
      try {
        const data = await apiFetch<ChatMessageItem[]>(`/api/v1/messages/project/${pid}`);
        setMessages(data || []);
        setConversations((prev) =>
          prev.map((c) => (c.projectId === pid ? { ...c, unreadCount: 0 } : c))
        );
      } catch (err) {
        if (!silent) {
          showError(err instanceof ApiError ? err.message : "Gagal memuat pesan proyek");
        }
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [user, showError]
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedProjectId) {
      loadMessages(selectedProjectId);
    }
  }, [selectedProjectId, loadMessages]);

  useEffect(() => {
    if (!user || !selectedProjectId) return;
    const id = setInterval(() => {
      loadMessages(selectedProjectId, true);
    }, 8000);
    return () => clearInterval(id);
  }, [user, selectedProjectId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !selectedProjectId) return;
    setSending(true);
    try {
      const created = await apiFetch<ChatMessageItem>(`/api/v1/messages/project/${selectedProjectId}`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      setMessages((prev) => [...prev, created]);
      setDraft("");
      setConversations((prev) =>
        prev.map((c) => (c.projectId === selectedProjectId ? { ...c, lastMessage: created } : c))
      );
    } catch (err) {
      showError(err instanceof ApiError ? err.message : "Gagal mengirim pesan");
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto bg-white rounded-3xl border border-gray-200 p-10 text-center">
          <MessageSquare className="w-12 h-12 text-[#F7941D] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Ruang Chat Tim Proyek</h1>
          <p className="text-sm text-gray-500 mt-1 mb-5">
            Masuk untuk berdiskusi langsung dengan anggota tim di proyek yang Anda ikuti.
          </p>
          <Link href="/login" className="px-6 py-2.5 rounded-xl bg-[#F5C344] text-gray-900 font-bold text-sm">
            Masuk Sekarang
          </Link>
        </div>
      </AppShell>
    );
  }

  const activeConvo = conversations.find((c) => c.projectId === selectedProjectId) || null;

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto">
        <div className="mb-4">
          <h1 className="text-2xl font-extrabold text-gray-900">Pesan Tim Proyek</h1>
          <p className="text-sm text-gray-500">Diskusikan progres dan koordinasi pekerjaan bersama anggota tim.</p>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-xs overflow-hidden grid md:grid-cols-12 h-[calc(100vh-14rem)] min-h-[480px]">
          {/* Conversations List */}
          <div
            className={`md:col-span-4 border-r border-gray-200/80 flex flex-col overflow-hidden ${
              selectedProjectId ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="p-4 border-b border-gray-100 font-bold text-xs uppercase tracking-wider text-gray-400">
              Grup Proyek ({conversations.length})
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
              {loadingConvos ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-16 rounded-2xl bg-gray-100 animate-pulse" />
                  ))}
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-8 text-center">
                  <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-gray-800">Belum ada ruang chat</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Buat proyek atau bergabunglah ke proyek di Marketplace untuk mulai mengobrol.
                  </p>
                </div>
              ) : (
                conversations.map((c) => {
                  const active = c.projectId === selectedProjectId;
                  return (
                    <button
                      key={c.projectId}
                      onClick={() => setSelectedProjectId(c.projectId)}
                      className={`w-full text-left p-4 flex items-center gap-3 transition-colors cursor-pointer ${
                        active ? "bg-[#FFF1E0]/70" : "hover:bg-gray-50"
                      }`}
                    >
                      <Avatar src={c.projectPicture} name={c.title} size={42} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-sm font-bold truncate ${active ? "text-[#D97706]" : "text-gray-900"}`}>
                            {c.title}
                          </p>
                          {c.unreadCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F7941D] text-white shrink-0">
                              {c.unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 truncate mt-0.5">
                          {c.lastMessage
                            ? `${c.lastMessage.senderName}: ${c.lastMessage.text}`
                            : `${c.memberCount} anggota • Belum ada pesan`}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Chat Thread */}
          <div
            className={`md:col-span-8 flex flex-col overflow-hidden ${
              selectedProjectId ? "flex" : "hidden md:flex"
            }`}
          >
            {activeConvo ? (
              <>
                <div className="px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-3 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => setSelectedProjectId(0)}
                      className="md:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <Avatar src={activeConvo.projectPicture} name={activeConvo.title} size={38} />
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-gray-900 truncate">{activeConvo.title}</h2>
                      <p className="text-[11px] text-gray-500 inline-flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {activeConvo.memberCount} anggota tim
                      </p>
                    </div>
                  </div>
                  <Link
                    href={`/projects/${activeConvo.projectId}`}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 hover:border-[#F7941D] text-xs font-semibold text-gray-700 shrink-0"
                  >
                    Detail Proyek
                  </Link>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F8F9FB]/60">
                  {loadingMsgs ? (
                    <div className="text-center py-10 text-xs text-gray-400">Memuat percakapan...</div>
                  ) : messages.length === 0 ? (
                    <div className="text-center py-12">
                      <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                      <p className="text-sm font-semibold text-gray-700">Belum ada pesan di proyek ini</p>
                      <p className="text-xs text-gray-500 mt-1">Mulai obrolan pertama dengan tim Anda!</p>
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMe = m.senderId === user.userId;
                      return (
                        <div key={m.id} className={`flex items-end gap-2.5 ${isMe ? "justify-end" : "justify-start"}`}>
                          {!isMe && <Avatar src={m.senderPicture} name={m.senderName} size={30} />}
                          <div
                            className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm shadow-2xs ${
                              isMe
                                ? "bg-[#F7941D] text-white rounded-br-xs"
                                : "bg-white border border-gray-200/80 text-gray-800 rounded-bl-xs"
                            }`}
                          >
                            {!isMe && (
                              <p className="text-[11px] font-bold text-[#D97706] mb-0.5">{m.senderName}</p>
                            )}
                            <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>
                            <p
                              className={`text-[10px] mt-1 ${
                                isMe ? "text-orange-100 text-right" : "text-gray-400"
                              }`}
                            >
                              {formatDateTimeId(m.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form onSubmit={handleSend} className="p-4 border-t border-gray-100 bg-white flex items-center gap-2.5">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Tulis pesan untuk tim..."
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 focus:border-[#F7941D] focus:outline-none text-sm bg-gray-50/70 focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#F7941D] hover:bg-[#e58412] disabled:opacity-50 text-white font-bold text-sm inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Kirim</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="w-12 h-12 text-gray-300 mb-3" />
                <p className="font-bold text-gray-800">Pilih proyek untuk mulai mengobrol</p>
                <p className="text-xs text-gray-500 mt-1 max-w-sm">
                  Semua diskusi proyek yang Anda miliki atau ikuti terorganisir rapi di sini.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="max-w-6xl mx-auto h-96 bg-white rounded-3xl border border-gray-200 animate-pulse" />
        </AppShell>
      }
    >
      <MessagesPageContent />
    </Suspense>
  );
}
