"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";

interface Photo {
  id: string;
  filename: string;
  url: string;
}

interface DeviceConfig {
  id: string;
  name: string;
  slug: string;
  intervalSeconds: number;
  mode: string;
  showClock: boolean;
  showCalendar: boolean;
  widgetPosition: string;
}

interface PlayerData {
  device: DeviceConfig;
  album: { id: string; name: string } | null;
  photos: Photo[];
}

const transitionClasses = [
  "player-photo-zoom-in",
  "player-photo-zoom-out",
  "player-photo-pan-left",
  "player-photo-pan-right",
  "player-photo-pan-up",
  "player-photo-pan-down",
];

function MiniCalendar() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const today = now.getDate();

  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthNames = [
    "Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6",
    "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12",
  ];

  const dayHeaders = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="text-white text-center min-w-[clamp(150px,18vw,250px)]">
      <div className="font-bold text-[clamp(0.85rem,1.35vw,1.25rem)] mb-[clamp(0.35rem,0.8vw,0.75rem)] tracking-wide">
        {monthNames[month]} {year}
      </div>
      <div className="grid grid-cols-7 gap-[clamp(1px,0.25vw,4px)] text-[clamp(0.65rem,0.9vw,0.95rem)]">
        {dayHeaders.map((d) => (
          <div key={d} className="font-bold py-[clamp(1px,0.25vw,4px)] text-gray-300">{d}</div>
        ))}
        {cells.map((day, i) => (
          <div
            key={i}
            className={`py-[clamp(1px,0.25vw,4px)] min-h-[clamp(18px,2vw,28px)] ${
              day === today
                ? "bg-white text-black rounded-full font-bold"
                : day
                ? "text-gray-200"
                : ""
            }`}
          >
            {day || ""}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PlayerPage() {
  const params = useParams();
  const slug = params.slug as string;
  const [data, setData] = useState<PlayerData | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fade, setFade] = useState(true);
  const [transitionSeed, setTransitionSeed] = useState(0);
  const [time, setTime] = useState(new Date());
  const [error, setError] = useState("");
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const shuffledRef = useRef<number[]>([]);

  const fetchConfig = useCallback(async () => {
    try {
      const res = await fetch(`/api/player/${slug}/config`);
      if (res.ok) {
        const d = await res.json();
        setData(d);
        setError("");
        // If mode is random, reshuffle
        if (d.device?.mode === "random" && d.photos?.length > 0) {
          const indices = d.photos.map((_: unknown, i: number) => i);
          for (let i = indices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [indices[i], indices[j]] = [indices[j], indices[i]];
          }
          shuffledRef.current = indices;
        }
      } else if (res.status === 404) {
        setError("Thiết bị không tồn tại");
      }
    } catch {
      setError("Lỗi kết nối");
    }
  }, [slug]);

  // Fetch config every 30s
  useEffect(() => {
    fetchConfig();
    const configInterval = setInterval(fetchConfig, 30000);
    return () => clearInterval(configInterval);
  }, [fetchConfig]);

  // Heartbeat every 15s
  useEffect(() => {
    const heartbeat = async () => {
      try {
        await fetch(`/api/player/${slug}/heartbeat`, { method: "POST" });
      } catch {
        // ignore
      }
    };
    heartbeat();
    const hbInterval = setInterval(heartbeat, 15000);
    return () => clearInterval(hbInterval);
  }, [slug]);

  // Clock update every second
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Photo slideshow
  useEffect(() => {
    if (!data || !data.photos || data.photos.length === 0) return;

    const interval = (data.device?.intervalSeconds || 10) * 1000;

    intervalRef.current = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setCurrentIndex((prev: number) => (prev + 1) % data.photos.length);
        setTransitionSeed((prev: number) => prev + 1);
        setFade(true);
      }, 700);
    }, interval);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [data]);

  const getPositionClass = (pos: string) => {
    switch (pos) {
      case "top-left":
        return "top-[clamp(0.75rem,2vw,1.5rem)] left-[clamp(0.75rem,2vw,1.5rem)]";
      case "top-right":
        return "top-[clamp(0.75rem,2vw,1.5rem)] right-[clamp(0.75rem,2vw,1.5rem)]";
      case "bottom-left":
        return "bottom-[clamp(0.75rem,2vw,1.5rem)] left-[clamp(0.75rem,2vw,1.5rem)]";
      case "bottom-right":
        return "bottom-[clamp(0.75rem,2vw,1.5rem)] right-[clamp(0.75rem,2vw,1.5rem)]";
      default:
        return "top-[clamp(0.75rem,2vw,1.5rem)] right-[clamp(0.75rem,2vw,1.5rem)]";
    }
  };

  const formatTime = (d: Date) => {
    const h = String(d.getHours()).padStart(2, "0");
    const m = String(d.getMinutes()).padStart(2, "0");
    return `${h}:${m}`;
  };

  const formatDate = (d: Date) => {
    const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    const day = days[d.getDay()];
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return { day, date: `${dd}/${mm}/${yyyy}` };
  };

  const formatDate2 = formatDate(time);

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-center">
          <p className="text-2xl mb-2">🖼️</p>
          <p className="text-xl">{error}</p>
          <p className="text-gray-400 mt-2">Đang chờ cấu hình từ quản trị viên...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <p className="text-white text-xl">Đang tải...</p>
      </div>
    );
  }

  if (!data.album || data.photos.length === 0) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-white text-center">
          <p className="text-2xl mb-2">🖼️</p>
          <p className="text-xl">Thiết bị: {data.device.name}</p>
          <p className="text-gray-400 mt-2">Chưa có album hoặc album trống. Đang chờ...</p>
        </div>
      </div>
    );
  }

  const photos = data.device.mode === "random" && shuffledRef.current.length > 0
    ? shuffledRef.current.map((i: number) => data.photos[i])
    : data.photos;

  const currentPhoto = photos[currentIndex % photos.length];
  const currentTransition = transitionClasses[transitionSeed % transitionClasses.length];

  return (
    <div className="min-h-screen bg-black flex items-center justify-center overflow-hidden relative">
      {/* Photo */}
      {currentPhoto && (
        <div
          key={`${currentPhoto.id}-${transitionSeed}`}
          className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-in-out ${
            fade ? "opacity-100 scale-100 blur-0" : "opacity-0 scale-[1.015] blur-sm"
          }`}
        >
          <img
            src={currentPhoto.url}
            alt=""
            className={`max-h-screen max-w-full object-contain will-change-transform ${currentTransition}`}
          />
        </div>
      )}

      {/* Widget: Clock & Calendar */}
      {data.device.showClock && (
        <div
          className={`absolute ${getPositionClass(data.device.widgetPosition)} bg-black/35 backdrop-blur-[2px] rounded-[clamp(0.75rem,1.6vw,1.5rem)] px-[clamp(0.9rem,2.3vw,2rem)] py-[clamp(0.7rem,1.7vw,1.5rem)] text-white pointer-events-none shadow-xl ring-1 ring-white/10`}
        >
          <div className="text-center">
            <div className="text-[clamp(2.25rem,5.8vw,5rem)] font-light tracking-wider leading-none drop-shadow-lg">{formatTime(time)}</div>
            <div className="text-[clamp(0.95rem,2vw,1.75rem)] mt-[clamp(0.35rem,0.9vw,0.75rem)] font-medium text-gray-100">{formatDate2.day}</div>
            <div className="text-[clamp(0.8rem,1.6vw,1.35rem)] mt-[clamp(0.1rem,0.35vw,0.25rem)] text-gray-200">{formatDate2.date}</div>
          </div>
          {data.device.showCalendar && (
            <div className="mt-[clamp(0.55rem,1.4vw,1.25rem)] border-t border-white/15 pt-[clamp(0.45rem,1.1vw,1rem)]">
              <MiniCalendar />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
