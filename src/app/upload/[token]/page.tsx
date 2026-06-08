"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";

interface TokenInfo {
  albumName: string;
  label: string;
  expiresAt: string;
  remaining: number;
  maxUploads: number;
  usedCount: number;
}

interface UploadItem {
  id: string;
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  progress: number;
}

export default function PublicUploadPage() {
  const params = useParams();
  const token = params.token as string;
  const [tokenInfo, setTokenInfo] = useState<TokenInfo | null>(null);
  const [tokenError, setTokenError] = useState("");
  const [items, setItems] = useState<UploadItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedCount, setUploadedCount] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/upload/${token}`)
      .then((res) => {
        if (!res.ok) return res.json().then((d) => { throw new Error(d.error || "Token không hợp lệ"); });
        return res.json();
      })
      .then((d) => setTokenInfo(d))
      .catch((e) => setTokenError(e.message));
  }, [token]);

  const addFiles = (files: FileList | File[]) => {
    const arr = Array.from(files);
    const newItems: UploadItem[] = arr.map((f) => ({
      id: Math.random().toString(36).slice(2),
      file: f,
      status: "pending",
      progress: 0,
    }));
    setItems((prev) => [...prev, ...newItems]);
    // Auto-upload each new item
    newItems.forEach((item) => uploadItem(item));
  };

  const uploadItem = async (item: UploadItem) => {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: "uploading", progress: 10 } : i))
    );

    const form = new FormData();
    form.append("file", item.file);

    try {
      const res = await fetch(`/api/upload/${token}`, { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setItems((prev) =>
          prev.map((i) => (i.id === item.id ? { ...i, status: "done", progress: 100 } : i))
        );
        setUploadedCount((c) => c + 1);
        setTokenInfo((prev) => prev ? { ...prev, remaining: Math.max(0, prev.remaining - 1), usedCount: prev.usedCount + 1 } : prev);
      } else {
        setItems((prev) =>
          prev.map((i) =>
            i.id === item.id ? { ...i, status: "error", progress: 0, error: body.error || "Upload thất bại" } : i
          )
        );
      }
    } catch {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: "error", progress: 0, error: "Lỗi mạng" } : i))
      );
    }
  };

  const retryItem = (item: UploadItem) => {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, status: "pending", error: undefined } : i))
    );
    uploadItem({ ...item, status: "pending", error: undefined });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  };

  if (tokenError) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center">
          <div className="text-5xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">Không thể upload</h1>
          <p className="text-gray-500 text-sm">{tokenError}</p>
        </div>
      </div>
    );
  }

  if (!tokenInfo) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400">Đang tải...</p>
      </div>
    );
  }

  const expiresDate = new Date(tokenInfo.expiresAt);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-sm p-6 mb-4">
          <div className="flex items-center gap-3 mb-1">
            <span className="text-3xl">📸</span>
            <div>
              <h1 className="text-xl font-bold text-gray-800">
                {tokenInfo.label || `Upload vào album`}
              </h1>
              <p className="text-sm text-gray-500">Album: {tokenInfo.albumName}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between text-sm">
            <div className="text-gray-500">
              Còn lại:{" "}
              <span className={`font-semibold ${tokenInfo.remaining === 0 ? "text-red-500" : "text-green-600"}`}>
                {tokenInfo.remaining} / {tokenInfo.maxUploads} ảnh
              </span>
            </div>
            <div className="text-gray-400 text-xs">
              HH: {expiresDate.toLocaleString("vi-VN")}
            </div>
          </div>
          {tokenInfo.remaining > 0 && (
            <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: `${((tokenInfo.maxUploads - tokenInfo.remaining) / tokenInfo.maxUploads) * 100}%` }}
              />
            </div>
          )}
        </div>

        {/* Upload area */}
        {tokenInfo.remaining > 0 ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`bg-white rounded-2xl shadow-sm border-2 border-dashed p-8 text-center cursor-pointer transition-colors mb-4 ${
              isDragging ? "border-blue-400 bg-blue-50" : "border-gray-200 hover:border-blue-300 hover:bg-blue-50/30"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
              className="hidden"
              onChange={(e) => e.target.files && addFiles(e.target.files)}
            />
            <div className="text-4xl mb-3">{isDragging ? "📥" : "📤"}</div>
            <p className="font-semibold text-gray-700">Chạm để chọn ảnh</p>
            <p className="text-sm text-gray-400 mt-1">JPG · PNG · WebP · HEIC/HEIF</p>
            <p className="text-xs text-gray-400 mt-1">Tối đa {process.env.NEXT_PUBLIC_MAX_MB || 20}MB mỗi ảnh</p>
          </div>
        ) : (
          <div className="bg-orange-50 border border-orange-200 rounded-2xl p-6 text-center mb-4">
            <div className="text-3xl mb-2">🔒</div>
            <p className="text-orange-700 font-medium">Đã đạt giới hạn upload</p>
          </div>
        )}

        {/* Upload list */}
        {items.length > 0 && (
          <div className="space-y-2">
            {[...items].reverse().map((item) => (
              <div key={item.id} className="bg-white rounded-xl shadow-sm p-4 flex items-center gap-3">
                <div className="text-2xl flex-shrink-0">
                  {item.status === "done" ? "✅" : item.status === "error" ? "❌" : item.status === "uploading" ? "⏳" : "🖼️"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-700 truncate">{item.file.name}</p>
                  {item.status === "uploading" && (
                    <div className="mt-1 h-1 bg-gray-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 rounded-full animate-pulse w-1/2" />
                    </div>
                  )}
                  {item.status === "error" && (
                    <p className="text-xs text-red-500 mt-0.5">{item.error}</p>
                  )}
                  {item.status === "done" && (
                    <p className="text-xs text-green-600 mt-0.5">Đã upload thành công</p>
                  )}
                </div>
                {item.status === "error" && (
                  <button
                    onClick={() => retryItem(item)}
                    className="text-xs text-blue-600 hover:underline flex-shrink-0"
                  >
                    Thử lại
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {uploadedCount > 0 && (
          <div className="mt-4 text-center text-sm text-gray-500">
            Đã upload {uploadedCount} ảnh trong phiên này
          </div>
        )}
      </div>
    </div>
  );
}
