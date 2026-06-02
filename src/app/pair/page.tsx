"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface PairingSession {
  id: string;
  code: string;
  expiresAt: string;
}

export default function PairPage() {
  const router = useRouter();
  const [session, setSession] = useState<PairingSession | null>(null);
  const [status, setStatus] = useState("Đang tạo mã ghép thiết bị...");
  const [error, setError] = useState("");

  const createSession = useCallback(async () => {
    setError("");
    setStatus("Đang tạo mã ghép thiết bị...");
    const res = await fetch("/api/pairing/create", { method: "POST" });
    if (!res.ok) {
      setError("Không thể tạo mã pairing. Vui lòng thử lại.");
      return;
    }
    setSession(await res.json());
    setStatus("Đang chờ quản trị viên ghép thiết bị...");
  }, []);

  useEffect(() => {
    createSession();
  }, [createSession]);

  useEffect(() => {
    if (!session) return;
    const poll = async () => {
      try {
        const res = await fetch(`/api/pairing/status?id=${encodeURIComponent(session.id)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === "CLAIMED" && data.deviceSlug) {
          setStatus("Đã ghép thiết bị. Đang mở trình chiếu...");
          router.replace(`/play/${data.deviceSlug}`);
        } else if (data.status === "EXPIRED") {
          setStatus("Mã pairing đã hết hạn.");
        }
      } catch {
        // Keep polling when the network is temporarily unavailable.
      }
    };
    poll();
    const timer = setInterval(poll, 3000);
    return () => clearInterval(timer);
  }, [router, session]);

  const expired = session ? new Date(session.expiresAt).getTime() <= Date.now() : false;

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-2xl text-center">
        <h1 className="text-3xl font-semibold mb-3">Ghép thiết bị Photo Frame</h1>
        <p className="text-slate-300 mb-8">Vào Admin &gt; Pairing &gt; nhập mã này để ghép thiết bị</p>
        {error ? (
          <div className="space-y-4">
            <p className="text-red-300">{error}</p>
            <button onClick={createSession} className="rounded-md bg-blue-600 px-5 py-3 font-medium">Thử lại</button>
          </div>
        ) : session ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-white/15 bg-white/5 px-6 py-10">
              <p className="font-mono text-[clamp(3rem,12vw,7rem)] font-bold tracking-[0.18em]">{session.code}</p>
            </div>
            <p className="text-slate-300">{status}</p>
            <p className="text-sm text-slate-400">Hết hạn lúc {new Date(session.expiresAt).toLocaleTimeString("vi-VN")}</p>
            {(expired || status.includes("hết hạn")) && (
              <button onClick={createSession} className="rounded-md bg-blue-600 px-5 py-3 font-medium">Tạo mã mới</button>
            )}
          </div>
        ) : (
          <p className="text-slate-300">{status}</p>
        )}
      </div>
    </main>
  );
}
