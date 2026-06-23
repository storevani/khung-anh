"use client";

import { useEffect, useState } from "react";

interface Device {
  id: string;
  name: string;
  slug: string;
  albumId: string | null;
  lastSeenAt: string | null;
  album: { name: string } | null;
}

export default function DashboardPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);
  const [commandingId, setCommandingId] = useState<string | null>(null);
  const [commandMessage, setCommandMessage] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchDevices();
    const interval = setInterval(fetchDevices, 15000);
    return () => clearInterval(interval);
  }, []);

  const fetchDevices = async () => {
    try {
      const res = await fetch("/api/admin/devices");
      if (res.ok) {
        const data = await res.json();
        setDevices(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const getStatus = (lastSeenAt: string | null) => {
    if (!lastSeenAt) return "never";
    const diff = Date.now() - new Date(lastSeenAt).getTime();
    return diff <= 45000 ? "online" : "offline";
  };

  const formatLastSeen = (lastSeenAt: string | null) => {
    if (!lastSeenAt) return "Chưa từng kết nối";
    const seconds = Math.max(0, Math.floor((Date.now() - new Date(lastSeenAt).getTime()) / 1000));
    if (seconds < 60) return `${seconds} giây trước`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} phút trước`;
    return new Date(lastSeenAt).toLocaleString("vi-VN");
  };

  const copyPlayerUrl = (slug: string) => {
    const url = `${window.location.origin}/play/${slug}`;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(() => alert("Đã copy URL player!"));
    } else {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      alert("Đã copy URL player!");
    }
  };

  const sendCommand = async (deviceId: string, action: string) => {
    setCommandingId(deviceId);
    try {
      const res = await fetch(`/api/admin/devices/${deviceId}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setCommandMessage((prev) => ({ ...prev, [deviceId]: body.error || "Không gửi được lệnh" }));
      } else {
        setCommandMessage((prev) => ({ ...prev, [deviceId]: `Đã gửi lệnh ${action}` }));
      }
    } catch {
      setCommandMessage((prev) => ({ ...prev, [deviceId]: "Không gửi được lệnh" }));
    } finally {
      setTimeout(() => setCommandingId((prev) => (prev === deviceId ? null : prev)), 1500);
      setTimeout(() => {
        setCommandMessage((prev) => {
          const next = { ...prev };
          delete next[deviceId];
          return next;
        });
      }, 3000);
    }
  };

  if (loading) {
    return <p className="text-gray-500">Đang tải...</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Dashboard</h1>

      {devices.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          Chưa có thiết bị nào. Hãy tạo thiết bị trong mục &quot;Thiết bị&quot;.
        </div>
      ) : (
        <div className="space-y-4">
          {devices.map((device: Device) => {
            const status = getStatus(device.lastSeenAt);
            const isOnline = status === "online";
            const isCommanding = commandingId === device.id;

            return (
              <div key={device.id} className="bg-white shadow rounded-lg p-5">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  {/* Device info */}
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                        isOnline ? "bg-green-500" : status === "offline" ? "bg-red-400" : "bg-gray-300"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900">{device.name}</span>
                        <span className="text-xs font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{device.slug}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                            isOnline
                              ? "bg-green-100 text-green-700"
                              : status === "offline"
                              ? "bg-red-100 text-red-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {isOnline ? "Online" : status === "offline" ? "Offline" : "Never seen"}
                        </span>
                      </div>
                      <div className="text-sm text-gray-500 mt-0.5">
                        {device.album?.name ? (
                          <span>Album: {device.album.name}</span>
                        ) : (
                          <span className="text-red-400">Chưa gán album</span>
                        )}
                        <span className="mx-2 text-gray-300">·</span>
                        <span>{formatLastSeen(device.lastSeenAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => copyPlayerUrl(device.slug)}
                      className="text-sm text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50"
                    >
                      📋 Copy URL
                    </button>
                    <a
                      href={`/play/${device.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm text-green-600 hover:text-green-800 px-2 py-1 rounded hover:bg-green-50"
                    >
                      👁 Preview
                    </a>
                  </div>
                </div>

                {/* Remote commands — only show for online devices */}
                {isOnline && (
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-gray-400 font-medium mr-1">Điều khiển:</span>
                      {([
                        { action: "prev", label: "⏮", title: "Ảnh trước" },
                        { action: "next", label: "⏭", title: "Ảnh tiếp" },
                        { action: "pause", label: "⏸", title: "Tạm dừng" },
                        { action: "resume", label: "▶️", title: "Tiếp tục" },
                        { action: "reload", label: "🔄", title: "Reload player" },
                        { action: "clear_cache", label: "🗑️", title: "Xóa cache player" },
                      ] as const).map(({ action, label, title }) => (
                        <button
                          key={action}
                          onClick={() => sendCommand(device.id, action)}
                          disabled={isCommanding}
                          title={title}
                          className="text-lg px-2 py-1 rounded border border-gray-200 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
                        >
                          {label}
                        </button>
                      ))}
                      {isCommanding && (
                        <span className="text-xs text-blue-500 animate-pulse">Đã gửi lệnh...</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
