"use client";

import { useEffect, useState } from "react";

interface Album {
  id: string;
  name: string;
}

interface Schedule {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  albumId: string | null;
  action: "PLAY_ALBUM" | "SLEEP";
  enabled: boolean;
  daysOfWeek: string;
  album: Album | null;
}

const days = [
  { value: "mon", label: "T2" },
  { value: "tue", label: "T3" },
  { value: "wed", label: "T4" },
  { value: "thu", label: "T5" },
  { value: "fri", label: "T6" },
  { value: "sat", label: "T7" },
  { value: "sun", label: "CN" },
];

const emptyForm = {
  name: "",
  startTime: "08:00",
  endTime: "22:00",
  albumId: "",
  action: "PLAY_ALBUM" as "PLAY_ALBUM" | "SLEEP",
  enabled: true,
  daysOfWeek: ["mon", "tue", "wed", "thu", "fri"],
};

function parseDays(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function ScheduleManager({ deviceId, albums }: { deviceId: string; albums: Album[] }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const fetchSchedules = async () => {
    const res = await fetch(`/api/admin/devices/${deviceId}/schedules`);
    if (res.ok) setSchedules(await res.json());
  };

  useEffect(() => {
    fetchSchedules();
  }, [deviceId]);

  const resetForm = () => {
    setEditingId(null);
    setShowForm(false);
    setError("");
    setForm(emptyForm);
  };

  const toggleDay = (day: string) => {
    setForm({
      ...form,
      daysOfWeek: form.daysOfWeek.includes(day)
        ? form.daysOfWeek.filter((item) => item !== day)
        : [...form.daysOfWeek, day],
    });
  };

  const startEdit = (schedule: Schedule) => {
    setEditingId(schedule.id);
    setShowForm(true);
    setError("");
    setForm({
      name: schedule.name,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      albumId: schedule.albumId || "",
      action: schedule.action,
      enabled: schedule.enabled,
      daysOfWeek: parseDays(schedule.daysOfWeek),
    });
  };

  const saveSchedule = async () => {
    setError("");
    const res = await fetch(
      editingId ? `/api/admin/schedules/${editingId}` : `/api/admin/devices/${deviceId}/schedules`,
      {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, albumId: form.action === "PLAY_ALBUM" ? form.albumId : null }),
      }
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: "Không thể lưu lịch chiếu" }));
      setError(body.error || "Không thể lưu lịch chiếu");
      return;
    }
    resetForm();
    fetchSchedules();
  };

  const deleteSchedule = async (id: string) => {
    if (!confirm("Xóa khung giờ này?")) return;
    const res = await fetch(`/api/admin/schedules/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (editingId === id) resetForm();
      fetchSchedules();
    }
  };

  return (
    <div className="bg-white p-6 rounded-lg shadow space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold text-lg">Lịch chiếu</h3>
          <p className="text-sm text-gray-500">Khung giờ qua ngày như 22:00 - 07:00 được hỗ trợ.</p>
        </div>
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-3 py-2 rounded-md text-sm">
            + Thêm khung giờ
          </button>
        )}
      </div>

      {showForm && (
        <div className="border rounded-lg p-4 space-y-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Tên khung giờ"
            className="w-full px-3 py-2 border rounded-md"
          />
          <div className="grid grid-cols-2 gap-3">
            <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="px-3 py-2 border rounded-md" />
            <input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="px-3 py-2 border rounded-md" />
          </div>
          <div className="flex gap-2 flex-wrap">
            {days.map((day) => (
              <label key={day.value} className="flex items-center gap-1 text-sm">
                <input type="checkbox" checked={form.daysOfWeek.includes(day.value)} onChange={() => toggleDay(day.value)} />
                {day.label}
              </label>
            ))}
          </div>
          <select value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value as Schedule["action"] })} className="w-full px-3 py-2 border rounded-md">
            <option value="PLAY_ALBUM">Chiếu album</option>
            <option value="SLEEP">Màn hình nghỉ</option>
          </select>
          {form.action === "PLAY_ALBUM" && (
            <select value={form.albumId} onChange={(e) => setForm({ ...form, albumId: e.target.value })} className="w-full px-3 py-2 border rounded-md">
              <option value="">-- Chọn album --</option>
              {albums.map((album) => <option key={album.id} value={album.id}>{album.name}</option>)}
            </select>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
            Bật khung giờ
          </label>
          <div className="flex gap-2">
            <button onClick={saveSchedule} className="bg-green-600 text-white px-3 py-2 rounded-md text-sm">Lưu khung giờ</button>
            <button onClick={resetForm} className="bg-gray-200 px-3 py-2 rounded-md text-sm">Hủy</button>
          </div>
        </div>
      )}

      {schedules.length === 0 ? (
        <p className="text-sm text-gray-400">Chưa có khung giờ nào.</p>
      ) : (
        <div className="space-y-2">
          {schedules.map((schedule) => (
            <div key={schedule.id} className="flex justify-between gap-4 border rounded-md p-3 text-sm">
              <div>
                <p className="font-medium">{schedule.name} {!schedule.enabled && <span className="text-gray-400">(đang tắt)</span>}</p>
                <p className="text-gray-500">{schedule.startTime} - {schedule.endTime} · {parseDays(schedule.daysOfWeek).join(", ")}</p>
                <p className="text-gray-500">{schedule.action === "SLEEP" ? "Màn hình nghỉ" : `Album: ${schedule.album?.name || "không tồn tại"}`}</p>
              </div>
              <div className="space-x-2 whitespace-nowrap">
                <button onClick={() => startEdit(schedule)} className="text-blue-600">Sửa</button>
                <button onClick={() => deleteSchedule(schedule.id)} className="text-red-600">Xóa</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
