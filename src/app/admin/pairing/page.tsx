"use client";

import { useEffect, useState } from "react";

interface Album {
  id: string;
  name: string;
}

interface PendingSession {
  id: string;
  code: string;
  expiresAt: string;
}

const initialForm = {
  code: "",
  name: "",
  albumId: "",
  intervalSeconds: "10",
  mode: "sequential",
  imageFit: "blur-background",
  showClock: true,
  showCalendar: false,
  widgetPosition: "top-right",
};

export default function PairingPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [pending, setPending] = useState<PendingSession[]>([]);
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [playerUrl, setPlayerUrl] = useState("");

  const fetchPending = async () => {
    const res = await fetch("/api/admin/pairing/pending");
    if (res.ok) setPending(await res.json());
  };

  useEffect(() => {
    fetch("/api/admin/albums").then((res) => res.ok && res.json()).then((data) => data && setAlbums(data));
    fetchPending();
    const timer = setInterval(fetchPending, 15000);
    return () => clearInterval(timer);
  }, []);

  const claim = async () => {
    setError("");
    setPlayerUrl("");
    const res = await fetch("/api/admin/pairing/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const body = await res.json().catch(() => ({ error: "Không thể ghép thiết bị" }));
    if (!res.ok) {
      setError(body.error || "Không thể ghép thiết bị");
      return;
    }
    setPlayerUrl(`${window.location.origin}${body.playerUrl}`);
    setForm(initialForm);
    fetchPending();
  };

  const copyPlayerUrl = () => {
    navigator.clipboard?.writeText(playerUrl);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Pairing thiết bị</h1>
        <p className="text-sm text-gray-500 mt-1">Mở <code>/pair</code> trên thiết bị, sau đó nhập mã hiển thị tại đây.</p>
      </div>

      <div className="bg-white p-6 rounded-lg shadow space-y-4">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {playerUrl && (
          <div className="rounded-md bg-green-50 border border-green-200 p-3 text-sm">
            <p className="font-medium text-green-800">Ghép thiết bị thành công</p>
            <a href={playerUrl} target="_blank" rel="noreferrer" className="text-blue-600 break-all">{playerUrl}</a>
            <button onClick={copyPlayerUrl} className="ml-3 text-blue-600">Copy URL</button>
          </div>
        )}
        <input
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/\s/g, "") })}
          maxLength={6}
          placeholder="Mã pairing 6 ký tự"
          className="w-full px-3 py-2 border rounded-md font-mono uppercase tracking-widest"
        />
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tên thiết bị" className="w-full px-3 py-2 border rounded-md" />
        <select value={form.albumId} onChange={(e) => setForm({ ...form, albumId: e.target.value })} className="w-full px-3 py-2 border rounded-md">
          <option value="">-- Album mặc định --</option>
          {albums.map((album) => <option key={album.id} value={album.id}>{album.name}</option>)}
        </select>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select value={form.intervalSeconds} onChange={(e) => setForm({ ...form, intervalSeconds: e.target.value })} className="px-3 py-2 border rounded-md">
            {["5", "10", "15", "30", "60"].map((value) => <option key={value} value={value}>{value} giây</option>)}
          </select>
          <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="px-3 py-2 border rounded-md">
            <option value="sequential">Sequential</option>
            <option value="random">Random</option>
          </select>
          <select value={form.imageFit} onChange={(e) => setForm({ ...form, imageFit: e.target.value })} className="px-3 py-2 border rounded-md">
            <option value="contain">Contain</option>
            <option value="cover">Cover</option>
            <option value="blur-background">Blur background</option>
          </select>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.showClock} onChange={(e) => setForm({ ...form, showClock: e.target.checked })} /> Hiển thị đồng hồ</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.showCalendar} onChange={(e) => setForm({ ...form, showCalendar: e.target.checked })} /> Hiển thị lịch</label>
          <select value={form.widgetPosition} onChange={(e) => setForm({ ...form, widgetPosition: e.target.value })} className="px-3 py-2 border rounded-md">
            <option value="top-right">Góc phải trên</option>
            <option value="top-left">Góc trái trên</option>
            <option value="bottom-right">Góc phải dưới</option>
            <option value="bottom-left">Góc trái dưới</option>
          </select>
        </div>
        <button onClick={claim} className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700">Ghép thiết bị</button>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="font-bold mb-3">Mã đang chờ</h2>
        {pending.length === 0 ? <p className="text-sm text-gray-400">Không có mã pairing đang chờ.</p> : (
          <div className="space-y-2">
            {pending.map((session) => (
              <button key={session.id} onClick={() => setForm({ ...form, code: session.code })} className="block w-full border rounded-md p-3 text-left hover:bg-gray-50">
                <span className="font-mono font-bold tracking-widest">{session.code}</span>
                <span className="ml-3 text-sm text-gray-500">hết hạn {new Date(session.expiresAt).toLocaleTimeString("vi-VN")}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
