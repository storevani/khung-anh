"use client";

import { useEffect, useState, useRef } from "react";

interface Photo {
  id: string;
  filename: string;
  originalName: string;
  sortOrder: number;
  url: string;
  thumbnailUrl: string | null;
}

interface Album {
  id: string;
  name: string;
  _count: { photos: number };
  photos?: Photo[];
}

export default function AlbumsPage() {
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showImportUrl, setShowImportUrl] = useState(false);
  const [importUrls, setImportUrls] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ successCount: number; failed: Array<{ url: string; reason: string }> } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [qrModal, setQrModal] = useState<{
    url: string;
    albumName: string;
    expiresAt: string;
    maxUploads: number;
    qrDataUrl: string;
    label: string;
  } | null>(null);
  const [creatingToken, setCreatingToken] = useState(false);
  const [tokenOptions, setTokenOptions] = useState({ ttlHours: "4", maxUploads: "50", label: "" });
  const [draggedPhotoId, setDraggedPhotoId] = useState<string | null>(null);
  const [reorderSaving, setReorderSaving] = useState(false);

  useEffect(() => {
    fetchAlbums();
  }, []);

  const fetchAlbums = async () => {
    const res = await fetch("/api/admin/albums");
    if (res.ok) {
      setAlbums(await res.json());
    }
    setLoading(false);
  };

  const fetchAlbumDetail = async (id: string) => {
    setDetailLoading(true);
    const res = await fetch(`/api/admin/albums/${id}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedAlbum(data);
    }
    setDetailLoading(false);
  };

  const createAlbum = async () => {
    if (!newName.trim()) return;
    const res = await fetch("/api/admin/albums", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName }),
    });
    if (res.ok) {
      setNewName("");
      setShowCreate(false);
      fetchAlbums();
    }
  };

  const updateAlbum = async (id: string) => {
    if (!editName.trim()) return;
    const res = await fetch(`/api/admin/albums/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: editName }),
    });
    if (res.ok) {
      setEditingId(null);
      fetchAlbums();
      if (selectedAlbum?.id === id) {
        fetchAlbumDetail(id);
      }
    }
  };

  const deleteAlbum = async (id: string) => {
    if (!confirm("Xóa album này? Tất cả ảnh sẽ bị xóa.")) return;
    const res = await fetch(`/api/admin/albums/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSelectedAlbum(null);
      fetchAlbums();
    }
  };

  const uploadFiles = async (albumId: string, files: FileList) => {
    setUploading(true);
    const formData = new FormData();
    for (const file of Array.from(files)) {
      formData.append("files", file);
    }
    const res = await fetch(`/api/admin/albums/${albumId}/upload`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error || "Upload failed");
    }
    setUploading(false);
    fetchAlbumDetail(albumId);
    fetchAlbums();
  };

  const deletePhoto = async (photoId: string) => {
    if (!confirm("Xóa ảnh này?")) return;
    const res = await fetch(`/api/admin/photos/${photoId}`, {
      method: "DELETE",
    });
    if (res.ok && selectedAlbum) {
      fetchAlbumDetail(selectedAlbum.id);
      fetchAlbums();
    }
  };

  const importFromUrls = async () => {
    if (!selectedAlbum) return;
    const urls = importUrls.split(/\r?\n/).map((url) => url.trim()).filter(Boolean);
    setImporting(true);
    setImportResult(null);
    const res = await fetch(`/api/admin/albums/${selectedAlbum.id}/import-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ urls }),
    });
    const body = await res.json().catch(() => ({ error: "Import thất bại" }));
    if (!res.ok) {
      alert(body.error || "Import thất bại");
    } else {
      setImportResult(body);
      fetchAlbumDetail(selectedAlbum.id);
      fetchAlbums();
    }
    setImporting(false);
  };

  const createUploadToken = async (albumId: string, albumName: string) => {
    setCreatingToken(true);
    try {
      const res = await fetch(`/api/admin/albums/${albumId}/upload-token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ttlHours: Number(tokenOptions.ttlHours) || 4,
          maxUploads: Number(tokenOptions.maxUploads) || 50,
          label: tokenOptions.label,
        }),
      });
      if (!res.ok) { alert("Không thể tạo token"); return; }
      const data = await res.json();
      const uploadUrl = `${window.location.origin}/upload/${data.token}`;
      // Generate QR code using qrcode library
      const QRCode = (await import("qrcode")).default;
      const qrDataUrl = await QRCode.toDataURL(uploadUrl, { width: 240, margin: 2, color: { dark: "#1e293b", light: "#ffffff" } });
      setQrModal({
        url: uploadUrl,
        albumName,
        expiresAt: data.expiresAt,
        maxUploads: data.maxUploads,
        qrDataUrl,
        label: data.label || tokenOptions.label,
      });
    } catch (e) {
      alert("Lỗi khi tạo QR: " + (e instanceof Error ? e.message : ""));
    } finally {
      setCreatingToken(false);
    }
  };

  const movePhoto = async (targetPhotoId: string) => {
    if (!selectedAlbum?.photos || !draggedPhotoId || draggedPhotoId === targetPhotoId) return;
    const photos = selectedAlbum.photos;
    const fromIndex = photos.findIndex((photo) => photo.id === draggedPhotoId);
    const toIndex = photos.findIndex((photo) => photo.id === targetPhotoId);
    if (fromIndex < 0 || toIndex < 0) return;

    const nextPhotos = [...photos];
    const [moved] = nextPhotos.splice(fromIndex, 1);
    nextPhotos.splice(toIndex, 0, moved);
    const orderedPhotos = nextPhotos.map((photo, index) => ({ ...photo, sortOrder: index }));
    const previousAlbum = selectedAlbum;

    setSelectedAlbum({ ...selectedAlbum, photos: orderedPhotos });
    setReorderSaving(true);
    try {
      const res = await fetch(`/api/admin/albums/${selectedAlbum.id}/photos/reorder`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoIds: orderedPhotos.map((photo) => photo.id) }),
      });
      if (!res.ok) {
        setSelectedAlbum(previousAlbum);
        const err = await res.json().catch(() => ({}));
        alert(err.error || "Không thể lưu thứ tự ảnh");
      }
    } finally {
      setDraggedPhotoId(null);
      setReorderSaving(false);
    }
  };

  if (loading) return <p className="text-gray-500">Đang tải...</p>;

  return (
    <>
    <div className="flex gap-6">
      {/* Album list */}
      <div className="w-80 flex-shrink-0">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-2xl font-bold text-gray-800">Albums</h1>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-blue-600 text-white px-3 py-1.5 rounded-md text-sm hover:bg-blue-700"
          >
            + Tạo album
          </button>
        </div>

        {showCreate && (
          <div className="bg-white p-4 rounded-lg shadow mb-4">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên album"
              className="w-full px-3 py-2 border rounded-md mb-2"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && createAlbum()}
            />
            <div className="flex gap-2">
              <button
                onClick={createAlbum}
                className="bg-green-600 text-white px-3 py-1 rounded text-sm"
              >
                Tạo
              </button>
              <button
                onClick={() => { setShowCreate(false); setNewName(""); }}
                className="bg-gray-300 px-3 py-1 rounded text-sm"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {albums.map((album) => (
            <div
              key={album.id}
              onClick={() => fetchAlbumDetail(album.id)}
              className={`p-3 rounded-lg cursor-pointer border ${
                selectedAlbum?.id === album.id
                  ? "bg-blue-50 border-blue-300"
                  : "bg-white border-gray-200 hover:bg-gray-50"
              }`}
            >
              {editingId === album.id ? (
                <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="flex-1 px-2 py-1 border rounded text-sm"
                    autoFocus
                    onKeyDown={(e) => e.key === "Enter" && updateAlbum(album.id)}
                  />
                  <button
                    onClick={() => updateAlbum(album.id)}
                    className="text-green-600 text-sm"
                  >
                    ✓
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="text-gray-400 text-sm"
                  >
                    ✗
                  </button>
                </div>
              ) : (
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-gray-800">{album.name}</p>
                    <p className="text-sm text-gray-500">{album._count.photos} ảnh</p>
                  </div>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => {
                        setEditingId(album.id);
                        setEditName(album.name);
                      }}
                      className="text-gray-400 hover:text-blue-600 text-sm px-1"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => deleteAlbum(album.id)}
                      className="text-gray-400 hover:text-red-600 text-sm px-1"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Album detail */}
      <div className="flex-1">
        {selectedAlbum ? (
          <div>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">{selectedAlbum.name}</h2>
              <div className="flex gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && selectedAlbum) {
                      uploadFiles(selectedAlbum.id, e.target.files);
                    }
                  }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md text-sm hover:bg-blue-700 disabled:opacity-50"
                >
                  {uploading ? "Đang upload..." : "📤 Upload ảnh"}
                </button>
                <button
                  onClick={() => setShowImportUrl(!showImportUrl)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700"
                >
                  Import từ URL
                </button>
                <button
                  onClick={() => createUploadToken(selectedAlbum.id, selectedAlbum.name)}
                  disabled={creatingToken}
                  className="bg-purple-600 text-white px-4 py-2 rounded-md text-sm hover:bg-purple-700 disabled:opacity-50"
                >
                  {creatingToken ? "Đang tạo..." : "📲 QR Upload"}
                </button>
              </div>
            </div>
            <p className="mb-4 text-sm text-gray-500">Ho tro upload JPG, PNG, WebP, HEIC/HEIF.</p>

            <div className="bg-white rounded-lg shadow p-4 mb-4">
              <div className="grid gap-3 md:grid-cols-[1fr_140px_140px] md:items-end">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Nhãn link upload</label>
                  <input
                    value={tokenOptions.label}
                    onChange={(e) => setTokenOptions({ ...tokenOptions, label: e.target.value })}
                    placeholder="Ví dụ: Sinh nhật, Du lịch hè..."
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Hết hạn</label>
                  <select
                    value={tokenOptions.ttlHours}
                    onChange={(e) => setTokenOptions({ ...tokenOptions, ttlHours: e.target.value })}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  >
                    <option value="1">1 giờ</option>
                    <option value="4">4 giờ</option>
                    <option value="8">8 giờ</option>
                    <option value="24">24 giờ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1">Số ảnh</label>
                  <select
                    value={tokenOptions.maxUploads}
                    onChange={(e) => setTokenOptions({ ...tokenOptions, maxUploads: e.target.value })}
                    className="w-full px-3 py-2 border rounded-md text-sm"
                  >
                    <option value="10">10 ảnh</option>
                    <option value="25">25 ảnh</option>
                    <option value="50">50 ảnh</option>
                    <option value="100">100 ảnh</option>
                    <option value="200">200 ảnh</option>
                  </select>
                </div>
              </div>
            </div>

            {showImportUrl && (
              <div className="bg-white rounded-lg shadow p-4 mb-4 space-y-3">
                <textarea
                  value={importUrls}
                  onChange={(e) => setImportUrls(e.target.value)}
                  rows={6}
                  placeholder={"https://example.com/photo-1.jpg\nhttps://example.com/photo-2.webp\nhttps://example.com/photo-3.heic"}
                  className="w-full px-3 py-2 border rounded-md font-mono text-sm"
                />
                <div className="flex items-center gap-3">
                  <button
                    onClick={importFromUrls}
                    disabled={importing}
                    className="bg-green-600 text-white px-4 py-2 rounded-md text-sm disabled:opacity-50"
                  >
                    {importing ? "Đang import..." : "Bắt đầu import"}
                  </button>
                  <span className="text-sm text-gray-500">Mỗi dòng một URL, tối đa 20 URL.</span>
                  <span className="text-sm text-gray-500">Ho tro JPG, PNG, WebP, HEIC/HEIF.</span>
                </div>
                {importResult && (
                  <div className="text-sm">
                    <p className="text-green-700">Import thành công: {importResult.successCount} ảnh.</p>
                    {importResult.failed.length > 0 && (
                      <div className="mt-2 text-red-700">
                        <p>URL lỗi:</p>
                        <ul className="list-disc pl-5">
                          {importResult.failed.map((item, index) => (
                            <li key={`${item.url}-${index}`}><span className="break-all">{item.url}</span>: {item.reason}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {detailLoading ? (
              <p className="text-gray-500">Đang tải...</p>
            ) : selectedAlbum.photos && selectedAlbum.photos.length > 0 ? (
              <>
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-gray-500">Kéo thả ảnh để đổi thứ tự trình chiếu.</p>
                {reorderSaving && <span className="text-xs text-blue-600">Đang lưu thứ tự...</span>}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {selectedAlbum.photos.map((photo) => (
                  <div
                    key={photo.id}
                    draggable
                    onDragStart={() => setDraggedPhotoId(photo.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => movePhoto(photo.id)}
                    onDragEnd={() => setDraggedPhotoId(null)}
                    className={`group relative rounded-lg ${draggedPhotoId === photo.id ? "opacity-50 ring-2 ring-blue-400" : ""}`}
                  >
                    <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                      <img
                        src={photo.thumbnailUrl || photo.url}
                        alt={photo.originalName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const img = e.target as HTMLImageElement;
                          if (img.src !== new URL(photo.url, window.location.origin).href) {
                            img.src = photo.url;
                          }
                        }}
                      />
                    </div>
                    <button
                      onClick={() => deletePhoto(photo.id)}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      ✕
                    </button>
                    <div className="absolute top-1 left-1 bg-black/55 text-white rounded px-1.5 py-0.5 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity">
                      #{photo.sortOrder + 1}
                    </div>
                    <p className="text-xs text-gray-500 mt-1 truncate">{photo.originalName}</p>
                  </div>
                ))}
              </div>
              </>
            ) : (
              <div className="text-center py-12 text-gray-400 bg-white rounded-lg">
                Chưa có ảnh. Hãy upload ảnh vào album.
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-64 text-gray-400">
            Chọn album bên trái để xem chi tiết
          </div>
        )}
      </div>
    </div>

      {/* QR Upload Modal */}
      {qrModal && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={() => setQrModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-gray-800">📲 QR Upload</h2>
              <button onClick={() => setQrModal(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">&times;</button>
            </div>
            <p className="text-sm text-gray-500 mb-1">Album: <span className="font-medium text-gray-700">{qrModal.albumName}</span></p>
            {qrModal.label && (
              <p className="text-sm text-gray-500 mb-1">Nhãn: <span className="font-medium text-gray-700">{qrModal.label}</span></p>
            )}
            <p className="text-sm text-gray-500 mb-4">
              Hết hạn: {new Date(qrModal.expiresAt).toLocaleString("vi-VN")} · Tối đa {qrModal.maxUploads} ảnh
            </p>
            <div className="flex justify-center mb-4">
              <img src={qrModal.qrDataUrl} alt="QR Code upload" className="w-48 h-48" />
            </div>
            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <p className="text-xs text-gray-500 break-all font-mono">{qrModal.url}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  if (navigator.clipboard && window.isSecureContext) {
                    navigator.clipboard.writeText(qrModal.url).then(() => alert("Đã copy link!"));
                  } else {
                    const ta = document.createElement("textarea");
                    ta.value = qrModal.url; ta.style.position = "fixed"; ta.style.left = "-9999px";
                    document.body.appendChild(ta); ta.select(); document.execCommand("copy");
                    document.body.removeChild(ta); alert("Đã copy link!");
                  }
                }}
                className="flex-1 bg-blue-600 text-white py-2 rounded-lg text-sm hover:bg-blue-700"
              >
                📋 Copy Link
              </button>
              <a
                href={qrModal.qrDataUrl}
                download={`upload-${qrModal.albumName}.png`}
                className="flex-1 bg-purple-600 text-white py-2 rounded-lg text-sm hover:bg-purple-700 text-center"
              >
                Tải QR
              </a>
              <button
                onClick={() => setQrModal(null)}
                className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg text-sm hover:bg-gray-200"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
