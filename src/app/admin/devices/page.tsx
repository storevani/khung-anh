"use client";

import { useEffect, useState } from "react";

interface Album {
  id: string;
  name: string;
}

interface Device {
  id: string;
  name: string;
  slug: string;
  albumId: string | null;
  intervalSeconds: number;
  mode: string;
  showClock: boolean;
  showCalendar: boolean;
  widgetPosition: string;
  album: Album | null;
}

export default function DevicesPage() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    albumId: "",
    intervalSeconds: "10",
    mode: "sequential",
    showClock: true,
    showCalendar: false,
    widgetPosition: "top-right",
  });

  useEffect(() => {
    Promise.all([fetchDevices(), fetchAlbums()]);
  }, []);

  const fetchDevices = async () => {
    const res = await fetch("/api/admin/devices");
    if (res.ok) setDevices(await res.json());
    setLoading(false);
  };

  const fetchAlbums = async () => {
    const res = await fetch("/api/admin/albums");
    if (res.ok) setAlbums(await res.json());
  };

  const resetForm = () => {
    setForm({
      name: "",
      albumId: "",
      intervalSeconds: "10",
      mode: "sequential",
      showClock: true,
      showCalendar: false,
      widgetPosition: "top-right",
    });
    setShowCreate(false);
    setEditingId(null);
  };

  const startEdit = (device: Device) => {
    setEditingId(device.id);
    setForm({
      name: device.name,
      albumId: device.albumId || "",
      intervalSeconds: String(device.intervalSeconds),
      mode: device.mode,
      showClock: device.showClock,
      showCalendar: device.showCalendar,
      widgetPosition: device.widgetPosition,
    });
    setShowCreate(false);
  };

  const saveDevice = async () => {
    if (editingId) {
      const res = await fetch(`/api/admin/devices/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          albumId: form.albumId || null,
          showClock: form.showClock,
          showCalendar: form.showCalendar,
        }),
      });
      if (res.ok) {
        resetForm();
        fetchDevices();
      }
    } else {
      const res = await fetch("/api/admin/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          albumId: form.albumId || null,
          showClock: form.showClock,
          showCalendar: form.showCalendar,
        }),
      });
      if (res.ok) {
        resetForm();
        fetchDevices();
      }
    }
  };

  const deleteDevice = async (id: string) => {
    if (!confirm("Xóa thiết bị này?")) return;
    const res = await fetch(`/api/admin/devices/${id}`, { method: "DELETE" });
    if (res.ok) {
      fetchDevices();
      if (editingId === id) resetForm();
    }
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

  if (loading) return <p className="text-gray-500">Đang tải...</p>;

  const formFields = (
    <div className="bg-white p-6 rounded-lg shadow space-y-4">
      <h3 className="font-bold text-lg">{editingId ? "Sửa thiết bị" : "Tạo thiết bị mới"}</h3>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Tên thiết bị</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full px-3 py-2 border rounded-md"
          placeholder="VD: Phòng khách"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Album</label>
        <select
          value={form.albumId}
          onChange={(e) => setForm({ ...form, albumId: e.target.value })}
          className="w-full px-3 py-2 border rounded-md"
        >
          <option value="">-- Chọn album --</option>
          {albums.map((a: Album) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Thời gian chuyển ảnh (giây)</label>
          <select
            value={form.intervalSeconds}
            onChange={(e) => setForm({ ...form, intervalSeconds: e.target.value })}
            className="w-full px-3 py-2 border rounded-md"
          >
            <option value="5">5 giây</option>
            <option value="10">10 giây</option>
            <option value="15">15 giây</option>
            <option value="30">30 giây</option>
            <option value="60">60 giây</option>
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Chế độ trình chiếu</label>
          <select
            value={form.mode}
            onChange={(e) => setForm({ ...form, mode: e.target.value })}
            className="w-full px-3 py-2 border rounded-md"
          >
            <option value="sequential">Sequential (liên tục)</option>
            <option value="random">Random (ngẫu nhiên)</option>
          </select>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.showClock}
              onChange={(e) => setForm({ ...form, showClock: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm font-medium text-gray-700">Hiển thị đồng hồ</span>
          </label>
        </div>
        <div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.showCalendar}
              onChange={(e) => setForm({ ...form, showCalendar: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm font-medium text-gray-700">Hiển thị lịch</span>
          </label>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Vị trí widget</label>
          <select
            value={form.widgetPosition}
            onChange={(e) => setForm({ ...form, widgetPosition: e.target.value })}
            className="w-full px-3 py-2 border rounded-md"
          >
            <option value="top-right">Góc phải trên</option>
            <option value="top-left">Góc trái trên</option>
            <option value="bottom-right">Góc phải dưới</option>
            <option value="bottom-left">Góc trái dưới</option>
          </select>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={saveDevice}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
        >
          {editingId ? "Cập nhật" : "Tạo"}
        </button>
        <button
          onClick={resetForm}
          className="bg-gray-300 px-4 py-2 rounded-md hover:bg-gray-400"
        >
          Hủy
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800">Thiết bị trình chiếu</h1>
        {!showCreate && !editingId && (
          <button
            onClick={() => setShowCreate(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            + Thêm thiết bị
          </button>
        )}
      </div>

      {showCreate && formFields}
      {editingId && formFields}

      <div className="bg-white shadow rounded-lg overflow-hidden">
        {devices.length === 0 ? (
          <div className="p-8 text-center text-gray-400">Chưa có thiết bị nào</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tên</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Slug</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Album</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Interval</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Mode</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Widget</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {devices.map((device: Device) => (
                <tr key={device.id}>
                  <td className="px-6 py-4 font-medium text-gray-900">{device.name}</td>
                  <td className="px-6 py-4 text-sm text-gray-500 font-mono">{device.slug}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{device.album?.name || "—"}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{device.intervalSeconds}s</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{device.mode}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {device.showClock ? "🕐" : "—"} {device.showCalendar ? "📅" : ""} {device.widgetPosition}
                  </td>
                  <td className="px-6 py-4 text-sm space-x-2">
                    <button
                      onClick={() => copyPlayerUrl(device.slug)}
                      className="text-blue-600 hover:text-blue-800"
                    >
                      📋
                    </button>
                    <button
                      onClick={() => startEdit(device)}
                      className="text-gray-600 hover:text-blue-600"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => deleteDevice(device.id)}
                      className="text-gray-600 hover:text-red-600"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}