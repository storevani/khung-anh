"use client";

import { useEffect, useState, useRef } from "react";

interface Photo {
  id: string;
  filename: string;
  originalName: string;
  sortOrder: number;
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
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  if (loading) return <p className="text-gray-500">Đang tải...</p>;

  return (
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
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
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
              </div>
            </div>

            {detailLoading ? (
              <p className="text-gray-500">Đang tải...</p>
            ) : selectedAlbum.photos && selectedAlbum.photos.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {selectedAlbum.photos.map((photo) => (
                  <div key={photo.id} className="group relative">
                    <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                      <img
                        src={`/api/player/${selectedAlbum.id}/../photo/${photo.filename}`}
                        alt={photo.originalName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          // Try alternative URL
                          const img = e.target as HTMLImageElement;
                          img.src = `/api/admin/albums/${selectedAlbum.id}/photo/${photo.filename}`;
                        }}
                      />
                    </div>
                    <button
                      onClick={() => deletePhoto(photo.id)}
                      className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-6 h-6 text-xs opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                    >
                      ✕
                    </button>
                    <p className="text-xs text-gray-500 mt-1 truncate">{photo.originalName}</p>
                  </div>
                ))}
              </div>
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
  );
}