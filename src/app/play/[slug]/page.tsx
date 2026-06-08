"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams } from "next/navigation";

type WakeLockState = "pending" | "active" | "unsupported" | "blocked" | "released";

type AppWakeLockSentinel = EventTarget & {
  released: boolean;
  release: () => Promise<void>;
};

type AppWakeLock = {
  request: (type: "screen") => Promise<AppWakeLockSentinel>;
};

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
  imageFit: string;
}

interface PlayerData {
  state: "play" | "sleep";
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
  const [cursorVisible, setCursorVisible] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockState, setWakeLockState] = useState<WakeLockState>("pending");
  const [isOffline, setIsOffline] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [slideshowKey, setSlideshowKey] = useState(0);
  const playerRef = useRef<HTMLDivElement | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const cursorTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const wakeLockRef = useRef<AppWakeLockSentinel | null>(null);
  const shuffledRef = useRef<number[]>([]);
  const dataRef = useRef<PlayerData | null>(null);

  useEffect(() => { dataRef.current = data; }, [data]);

  const loadFromCache = useCallback((key: string) => {
    try {
      const cached = localStorage.getItem(key);
      if (cached) {
        const d = JSON.parse(cached) as PlayerData;
        if (!dataRef.current) {
          setData(d);
          setError("");
          if (d.device?.mode === "random" && d.photos?.length > 0 && shuffledRef.current.length === 0) {
            const indices = d.photos.map((_: unknown, i: number) => i);
            for (let i = indices.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [indices[i], indices[j]] = [indices[j], indices[i]];
            }
            shuffledRef.current = indices;
          }
        }
        setIsOffline(true);
      } else {
        if (!dataRef.current) setError("Lỗi kết nối");
        setIsOffline(true);
      }
    } catch {
      if (!dataRef.current) setError("Lỗi kết nối");
      setIsOffline(true);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    const key = `player_cache_${slug}`;
    try {
      const res = await fetch(`/api/player/${slug}/config`);
      if (res.ok) {
        const d = await res.json();
        try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* storage full */ }
        setData(d);
        setIsOffline(false);
        setError("");
        if (d.device?.mode === "random" && d.photos?.length > 0) {
          if (shuffledRef.current.length !== d.photos.length) {
            const indices = d.photos.map((_: unknown, i: number) => i);
            for (let i = indices.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [indices[i], indices[j]] = [indices[j], indices[i]];
            }
            shuffledRef.current = indices;
          }
        }
      } else if (res.status === 404) {
        setError("Thiết bị không tồn tại");
      } else {
        loadFromCache(key);
      }
    } catch {
      loadFromCache(key);
    }
  }, [slug, loadFromCache]);

  // Fetch config every 30s
  useEffect(() => {
    fetchConfig();
    const configInterval = setInterval(fetchConfig, 30000);
    return () => clearInterval(configInterval);
  }, [fetchConfig]);

  const handleCommand = useCallback((cmd: string) => {
    switch (cmd) {
      case "next":
        setFade(false);
        setTimeout(() => {
          setCurrentIndex((prev) => prev + 1);
          setTransitionSeed((prev) => prev + 1);
          setFade(true);
          setSlideshowKey((k) => k + 1);
        }, 700);
        break;
      case "prev":
        setFade(false);
        setTimeout(() => {
          setCurrentIndex((prev) => {
            const len = dataRef.current?.photos?.length ?? 1;
            return ((prev - 1) + len) % len;
          });
          setTransitionSeed((prev) => prev + 1);
          setFade(true);
          setSlideshowKey((k) => k + 1);
        }, 700);
        break;
      case "pause":
        setIsPaused(true);
        break;
      case "resume":
        setIsPaused(false);
        setSlideshowKey((k) => k + 1);
        break;
      case "reload":
        window.location.reload();
        break;
      case "clear_cache":
        try { localStorage.removeItem(`player_cache_${slug}`); } catch { /* ignore */ }
        setIsOffline(false);
        break;
    }
  }, [slug]);

  // Heartbeat every 15s
  useEffect(() => {
    const heartbeat = async () => {
      try {
        const res = await fetch(`/api/player/${slug}/heartbeat`, { method: "POST" });
        if (res.ok) {
          const body = await res.json().catch(() => ({}));
          if (body.command) {
            handleCommand(body.command);
          }
        }
      } catch {
        // ignore
      }
    };
    heartbeat();
    const hbInterval = setInterval(heartbeat, 15000);
    return () => clearInterval(hbInterval);
  }, [slug, handleCommand]);

  // Clock update every second
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const showCursorTemporarily = useCallback(() => {
    setCursorVisible(true);
    if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    cursorTimeoutRef.current = setTimeout(() => setCursorVisible(false), 3000);
  }, []);

  useEffect(() => {
    showCursorTemporarily();
    const updateFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", updateFullscreen);
      if (cursorTimeoutRef.current) clearTimeout(cursorTimeoutRef.current);
    };
  }, [showCursorTemporarily]);

  const requestWakeLock = useCallback(async () => {
    const wakeLock = (navigator as Navigator & { wakeLock?: AppWakeLock }).wakeLock;
    if (!wakeLock) {
      setWakeLockState("unsupported");
      return;
    }

    if (document.visibilityState !== "visible") return;

    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        setWakeLockState("active");
        return;
      }

      setWakeLockState("pending");
      const lock = await wakeLock.request("screen");
      wakeLockRef.current = lock;
      setWakeLockState("active");

      lock.addEventListener("release", () => {
        if (wakeLockRef.current === lock) {
          wakeLockRef.current = null;
          setWakeLockState("released");
        }
      });
    } catch {
      wakeLockRef.current = null;
      setWakeLockState("blocked");
    }
  }, []);

  useEffect(() => {
    requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", requestWakeLock);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", requestWakeLock);
      void wakeLockRef.current?.release().catch(() => undefined);
      wakeLockRef.current = null;
    };
  }, [requestWakeLock]);

  // Photo slideshow
  useEffect(() => {
    if (!data || !data.photos || data.photos.length === 0 || isPaused) return;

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
  }, [data, isPaused, slideshowKey]);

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

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await playerRef.current?.requestFullscreen();
      }
      await requestWakeLock();
    } catch {
      // Fullscreen may be blocked by browser or device policy.
    }
  };

  const wakeLockLabel = (() => {
    switch (wakeLockState) {
      case "active":
        return "Man hinh luon sang";
      case "unsupported":
        return "Trinh duyet chua ho tro giu sang";
      case "blocked":
        return "Khong bat duoc giu sang";
      case "released":
        return "Dang bat lai giu sang";
      default:
        return "Dang bat giu sang";
    }
  })();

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

  if (data.state === "sleep") {
    return (
      <div
        ref={playerRef}
        onMouseMove={showCursorTemporarily}
        onTouchStart={showCursorTemporarily}
        className={`h-screen bg-black overflow-hidden relative ${cursorVisible ? "" : "cursor-none"}`}
      >
        <button
          type="button"
          onClick={toggleFullscreen}
          className={`absolute bottom-4 right-4 z-30 rounded-md bg-black/45 px-3 py-2 text-sm text-white ring-1 ring-white/20 transition-opacity ${
            cursorVisible ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          {isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
        </button>
        <div className={`absolute bottom-4 left-4 z-30 flex flex-col gap-2 items-start transition-opacity ${
          cursorVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}>
          {isOffline && (
            <div className="rounded-md bg-orange-500/85 px-3 py-1.5 text-xs text-white ring-1 ring-orange-400/30 backdrop-blur-sm">
              📡 Offline — dùng cache
            </div>
          )}
          <div className="rounded-md bg-black/35 px-3 py-2 text-xs text-white/80 ring-1 ring-white/10 backdrop-blur-sm">
            {wakeLockLabel}
          </div>
        </div>
        {data.device.showClock && (
          <div className={`absolute ${getPositionClass(data.device.widgetPosition)} text-white pointer-events-none`}>
            <div className="text-center">
              <div className="text-[clamp(2.25rem,5.8vw,5rem)] font-light tracking-wider leading-none">
                {formatTime(time)}
              </div>
              <div className="text-[clamp(0.95rem,2vw,1.75rem)] mt-3">{formatDate2.day}</div>
              <div className="text-[clamp(0.8rem,1.6vw,1.35rem)] mt-1">{formatDate2.date}</div>
            </div>
          </div>
        )}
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
  const imageFit = data.device.imageFit || "contain";
  const mainPhotoClass = imageFit === "cover"
    ? "h-full w-full object-cover"
    : "max-h-screen max-w-full object-contain";

  return (
    <div
      ref={playerRef}
      onMouseMove={showCursorTemporarily}
      onTouchStart={showCursorTemporarily}
      className={`h-screen bg-black flex items-center justify-center overflow-hidden relative ${
        cursorVisible ? "" : "cursor-none"
      }`}
    >
      {/* Photo */}
      {currentPhoto && (
        <div
          key={`${currentPhoto.id}-${transitionSeed}`}
          className={`absolute inset-0 flex items-center justify-center transition-all duration-700 ease-in-out ${
            fade ? "opacity-100 scale-100 blur-0" : "opacity-0 scale-[1.015] blur-sm"
          }`}
        >
          {imageFit === "blur-background" && (
            <>
              <img
                src={currentPhoto.url}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-3xl opacity-80"
              />
              <div className="absolute inset-0 bg-black/30" />
            </>
          )}
          <img
            src={currentPhoto.url}
            alt=""
            className={`relative z-10 ${mainPhotoClass} will-change-transform ${currentTransition}`}
          />
        </div>
      )}

      <button
        type="button"
        onClick={toggleFullscreen}
        className={`absolute bottom-4 right-4 z-30 rounded-md bg-black/45 px-3 py-2 text-sm text-white ring-1 ring-white/20 backdrop-blur-sm transition-opacity hover:bg-black/65 ${
          cursorVisible ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        {isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
      </button>
      <div className={`absolute bottom-4 left-4 z-30 flex flex-col gap-2 items-start transition-opacity ${
        cursorVisible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}>
        {isOffline && (
          <div className="rounded-md bg-orange-500/85 px-3 py-1.5 text-xs text-white ring-1 ring-orange-400/30 backdrop-blur-sm">
            📡 Offline — dùng cache
          </div>
        )}
        <div className="rounded-md bg-black/35 px-3 py-2 text-xs text-white/80 ring-1 ring-white/10 backdrop-blur-sm">
          {wakeLockLabel}
        </div>
      </div>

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

      {isPaused && (
        <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
          <div className="text-white/40 text-8xl">⏸</div>
        </div>
      )}
    </div>
  );
}
