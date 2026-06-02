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

  if (loading) {
    return <p className="text-gray-500">Đang tải...</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Dashboard</h1>

      {devices.length === 0 ? (
        <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
          Chưa có thiết bị nào. Hãy tạo thiết bị trong mục "Thiết bị".
        </div>
      ) : (
        <div className="bg-white shadow rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Thiết bị
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Slug
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Album
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Trạng thái
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Heartbeat
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Hành động
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {devices.map((device: Device) => {
                const status = getStatus(device.lastSeenAt);
                return (
                  <tr key={device.id}>
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-gray-900">
                      {device.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                      {device.slug}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {device.album?.name || <span className="text-red-400">Chưa gán</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          status === "online"
                            ? "bg-green-100 text-green-800"
                            : status === "offline"
                            ? "bg-red-100 text-red-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {status === "online" ? "Online" : status === "offline" ? "Offline" : "Never seen"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatLastSeen(device.lastSeenAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <button
                        onClick={() => copyPlayerUrl(device.slug)}
                        className="text-blue-600 hover:text-blue-800 mr-3"
                      >
                        📋 Copy URL
                      </button>
                      <a
                        href={`/play/${device.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-green-600 hover:text-green-800"
                      >
                        Preview
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
