"use client";

import { useEffect, useState } from "react";

interface HealthData {
  albums: number;
  photos: number;
  devices: { total: number; online: number };
  storage: {
    dbSizeBytes: number;
    photosDirSizeBytes: number;
    writeable: boolean;
  };
  serverTime: string;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function StatCard({
  icon,
  label,
  value,
  sub,
  status,
}: {
  icon: string;
  label: string;
  value: string | number;
  sub?: string;
  status?: "ok" | "warn" | "error";
}) {
  const statusColors = {
    ok: "bg-green-50 border-green-200",
    warn: "bg-yellow-50 border-yellow-200",
    error: "bg-red-50 border-red-200",
  };
  const dotColors = {
    ok: "bg-green-500",
    warn: "bg-yellow-500",
    error: "bg-red-500",
  };

  return (
    <div
      className={`rounded-xl border p-5 flex flex-col gap-1 ${
        status ? statusColors[status] : "bg-white border-gray-200"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-2xl">{icon}</span>
        {status && (
          <span className={`w-2.5 h-2.5 rounded-full ${dotColors[status]}`} />
        )}
      </div>
      <div className="text-2xl font-bold text-gray-800 mt-1">{value}</div>
      <div className="text-sm font-medium text-gray-600">{label}</div>
      {sub && <div className="text-xs text-gray-400">{sub}</div>}
    </div>
  );
}

export default function HealthPage() {
  const [data, setData] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchHealth = async () => {
    try {
      const res = await fetch("/api/admin/health");
      if (res.ok) {
        setData(await res.json());
        setLastRefresh(new Date());
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 30_000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return <p className="text-gray-500">Đang tải...</p>;
  }

  if (!data) {
    return <p className="text-red-500">Không thể tải thông tin hệ thống.</p>;
  }

  const offlineCount = data.devices.total - data.devices.online;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">🩺 Hệ thống</h1>
        <div className="flex items-center gap-3">
          {lastRefresh && (
            <span className="text-xs text-gray-400">
              Cập nhật: {lastRefresh.toLocaleTimeString("vi-VN")}
            </span>
          )}
          <button
            onClick={fetchHealth}
            className="text-sm bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-md text-gray-600"
          >
            🔄 Làm mới
          </button>
        </div>
      </div>

      {/* Content stats */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Nội dung</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <StatCard icon="📁" label="Albums" value={data.albums} />
          <StatCard icon="🖼️" label="Ảnh" value={data.photos} />
          <StatCard
            icon="📺"
            label="Thiết bị"
            value={`${data.devices.online} / ${data.devices.total}`}
            sub={`${offlineCount > 0 ? `${offlineCount} offline` : "Tất cả online"}`}
            status={data.devices.online === data.devices.total && data.devices.total > 0 ? "ok" : offlineCount > 0 ? "warn" : undefined}
          />
        </div>
      </div>

      {/* Storage stats */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Lưu trữ</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <StatCard
            icon="🗄️"
            label="Database (app.db)"
            value={formatBytes(data.storage.dbSizeBytes)}
          />
          <StatCard
            icon="📂"
            label="Thư mục ảnh"
            value={formatBytes(data.storage.photosDirSizeBytes)}
            sub="Cập nhật mỗi 60 giây"
          />
          <StatCard
            icon="✍️"
            label="Ghi vào thư mục ảnh"
            value={data.storage.writeable ? "OK" : "Lỗi"}
            status={data.storage.writeable ? "ok" : "error"}
            sub={data.storage.writeable ? "Có thể ghi" : "Không có quyền ghi"}
          />
        </div>
      </div>

      {/* Server info */}
      <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">Máy chủ</h2>
        <div className="text-sm text-gray-600 space-y-1">
          <div>
            <span className="font-medium">Thời gian máy chủ:</span>{" "}
            {new Date(data.serverTime).toLocaleString("vi-VN")}
          </div>
        </div>
      </div>
    </div>
  );
}
