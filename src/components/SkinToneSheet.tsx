"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sun,
  SwitchCamera,
  X,
} from "lucide-react";
import {
  classifyCameraError,
  stopMediaStream,
  type CameraErrorInfo,
} from "@/lib/camera";
import { hapticTap } from "@/lib/haptics";
import {
  computeWhiteBalanceGains,
  sampleRepresentativeColor,
} from "@/lib/image-processing";
import {
  DEPTH_LABELS,
  estimateSkinProfileFromRgb,
  getAllMonkSwatches,
  getDepthGroup,
  getMonkSwatch,
  getSkinStyleGuide,
  UNDERTONE_OPTIONS,
} from "@/lib/skin-tone";
import type {
  RGB,
  SkinToneProfile,
  SkinUndertone,
  WhiteBalanceGains,
} from "@/lib/types";

interface SkinToneSheetProps {
  open: boolean;
  initialProfile: SkinToneProfile | null;
  onClose: () => void;
  onSave: (profile: SkinToneProfile) => void;
  onClear: () => void;
  onSaveAndBrowse: (profile: SkinToneProfile) => void;
}

type SheetTab = "manual" | "photo";

const MONK_SWATCHES = getAllMonkSwatches();

function readImageData(
  img: HTMLImageElement,
  maxDim = 800
): { data: Uint8ClampedArray; width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable.");
  ctx.drawImage(img, 0, 0, width, height);
  const frame = ctx.getImageData(0, 0, width, height);
  return { data: frame.data, width, height };
}

function dotRect(x: number, y: number, radius = 0.025) {
  return {
    x: Math.max(0, x - radius),
    y: Math.max(0, y - radius),
    width: radius * 2,
    height: radius * 2,
  };
}

export function SkinToneSheet({
  open,
  initialProfile,
  onClose,
  onSave,
  onClear,
  onSaveAndBrowse,
}: SkinToneSheetProps) {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const imageDataRef = useRef<{
    data: Uint8ClampedArray;
    width: number;
    height: number;
  } | null>(null);

  const [tab, setTab] = useState<SheetTab>("manual");
  const [mst, setMst] = useState<number>(initialProfile?.mst ?? 6);
  const [undertone, setUndertone] = useState<SkinUndertone>(
    initialProfile?.undertone ?? "warm"
  );
  const [source, setSource] = useState<"manual" | "photo">(
    initialProfile?.source ?? "manual"
  );
  const [ita, setIta] = useState<number | undefined>(initialProfile?.ita);
  const [hueAngle, setHueAngle] = useState<number | undefined>(
    initialProfile?.hueAngle
  );

  // Ephemeral selfie camera & photo state — never uploaded or stored
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraStatus, setCameraStatus] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [cameraError, setCameraError] = useState<CameraErrorInfo | null>(null);

  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [tapPoint, setTapPoint] = useState<{ x: number; y: number } | null>(null);
  const [sampledHex, setSampledHex] = useState<string | null>(null);
  const [sampleHint, setSampleHint] = useState<string | null>(null);
  const [wbPicking, setWbPicking] = useState(false);
  const [wbGains, setWbGains] = useState<WhiteBalanceGains | null>(null);

  const stopLiveCamera = useCallback(() => {
    stopMediaStream(cameraStreamRef.current);
    cameraStreamRef.current = null;
    if (liveVideoRef.current) {
      liveVideoRef.current.srcObject = null;
    }
  }, []);

  const startLiveCamera = useCallback(
    async (mode: "user" | "environment") => {
      stopLiveCamera();
      setCameraStatus("loading");
      setCameraError(null);
      setPhotoError(null);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setCameraStatus("error");
        setCameraError(classifyCameraError({ name: "NotSupportedError" }));
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 960 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        cameraStreamRef.current = stream;
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          await liveVideoRef.current.play();
        }
        setCameraStatus("ready");
      } catch (err) {
        stopLiveCamera();
        setCameraStatus("error");
        setCameraError(classifyCameraError(err));
      }
    },
    [stopLiveCamera]
  );

  useEffect(() => {
    if (!open || !liveCameraOpen || tab !== "photo") {
      stopLiveCamera();
      return;
    }
    void startLiveCamera(facingMode);
    const onPageHide = () => stopLiveCamera();
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      stopLiveCamera();
    };
  }, [open, liveCameraOpen, tab, facingMode, startLiveCamera, stopLiveCamera]);

  useEffect(() => {
    if (!open) {
      stopLiveCamera();
      setLiveCameraOpen(false);
      setFacingMode("user");
      setCameraError(null);
      setPhotoSrc(null);
      setPhotoError(null);
      setTapPoint(null);
      setSampledHex(null);
      setSampleHint(null);
      setWbPicking(false);
      setWbGains(null);
      imageDataRef.current = null;
      return;
    }
    setMst(initialProfile?.mst ?? 6);
    setUndertone(initialProfile?.undertone ?? "warm");
    setSource(initialProfile?.source ?? "manual");
    setIta(initialProfile?.ita);
    setHueAngle(initialProfile?.hueAngle);
    setTab("manual");
  }, [open, initialProfile, stopLiveCamera]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopLiveCamera();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, stopLiveCamera]);

  if (!open) return null;

  const currentSwatch = getMonkSwatch(mst);
  const depthGroup = getDepthGroup(mst);
  const guide = getSkinStyleGuide(depthGroup, undertone);

  const buildProfile = (): SkinToneProfile => ({
    mst,
    undertone,
    source,
    ...(ita !== undefined ? { ita } : {}),
    ...(hueAngle !== undefined ? { hueAngle } : {}),
    updatedAt: Date.now(),
  });

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please pick a JPEG, PNG, or WebP photo.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoSrc(reader.result);
        setPhotoError(null);
        setTapPoint(null);
        setSampledHex(null);
        setSampleHint(null);
        setWbPicking(false);
        setWbGains(null);
        imageDataRef.current = null;
      }
    };
    reader.onerror = () => {
      setPhotoError("Could not read that photo. Try another one.");
    };
    reader.readAsDataURL(file);
  };

  const applySampleAt = (
    x: number,
    y: number,
    gains: WhiteBalanceGains | null
  ) => {
    const imgData = imageDataRef.current;
    if (!imgData) return;
    try {
      const sample = sampleRepresentativeColor(
        imgData,
        dotRect(x, y),
        gains
      );
      const estimate = estimateSkinProfileFromRgb(sample.rgb as RGB);
      setMst(estimate.mst);
      setUndertone(estimate.suggestedUndertone);
      setSource("photo");
      setIta(estimate.ita);
      setHueAngle(estimate.hueAngle);
      setSampledHex(sample.hex);
      if (sample.quality?.warning === "shadow") {
        setSampleHint("Low light detected — try daylight or fine-tune in Pick shade.");
      } else if (sample.quality?.warning === "overexposed") {
        setSampleHint("Very bright glare — tap a softer area or fine-tune manually.");
      } else if (sample.quality?.warning === "mixed") {
        setSampleHint("Try tapping a flat patch of cheek or inner forearm.");
      } else {
        setSampleHint(null);
      }
    } catch {
      setPhotoError("Could not sample that spot. Tap directly on skin.");
    }
  };

  const handlePhotoClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const imgEl = imageRef.current;
    if (!imgEl || !imageDataRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    void hapticTap("light");
    setPhotoError(null);

    if (wbPicking) {
      try {
        const refSample = sampleRepresentativeColor(
          imageDataRef.current,
          dotRect(x, y)
        );
        const gains = computeWhiteBalanceGains(refSample.rgb);
        setWbGains(gains);
        setWbPicking(false);
        if (tapPoint) {
          applySampleAt(tapPoint.x, tapPoint.y, gains);
        }
      } catch {
        setPhotoError("Could not read white area. Try tapping plain paper.");
      }
      return;
    }

    setTapPoint({ x, y });
    applySampleAt(x, y, wbGains);
  };

  const captureSelfieFrame = () => {
    const video = liveVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    void hapticTap("medium");
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Mirror captured front-camera frame to match what the user saw in the preview
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopLiveCamera();
    setLiveCameraOpen(false);
    setPhotoSrc(dataUrl);
    setPhotoError(null);
    setTapPoint(null);
    setSampledHex(null);
    setSampleHint(null);
    setWbPicking(false);
    setWbGains(null);
    imageDataRef.current = null;
  };

  const resetPhoto = () => {
    stopLiveCamera();
    setLiveCameraOpen(false);
    setPhotoSrc(null);
    setPhotoError(null);
    setTapPoint(null);
    setSampledHex(null);
    setSampleHint(null);
    setWbPicking(false);
    setWbGains(null);
    imageDataRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      onClick={() => {
        stopLiveCamera();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="My skin tone"
    >
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
        aria-hidden="true"
      />

      <div
        className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-[24px] bg-[var(--paper)] shadow-2xl sm:rounded-[24px]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--rule)] px-5 pb-3.5 pt-4">
          <div className="min-w-0">
            <h2 className="font-display text-[26px] leading-tight text-[var(--ink)]">
              My skin tone
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              See colours and combos that bring out natural brightness.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopLiveCamera();
              onClose();
            }}
            aria-label="Close skin tone sheet"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] hover:opacity-80"
          >
            <X className="h-4 w-4" strokeWidth={1.7} />
          </button>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Mode switch */}
          <div
            role="tablist"
            aria-label="How to choose your skin tone"
            className="grid grid-cols-2 rounded-full bg-[var(--paper-deep)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "manual"}
              onClick={() => setTab("manual")}
              className={`h-9 rounded-full text-xs font-semibold transition-colors ${
                tab === "manual"
                  ? "bg-[var(--ink)] text-[#f6f4ef]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Pick shade
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "photo"}
              onClick={() => setTab("photo")}
              className={`h-9 rounded-full text-xs font-semibold transition-colors ${
                tab === "photo"
                  ? "bg-[var(--ink)] text-[#f6f4ef]"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Check photo
            </button>
          </div>

          {tab === "manual" ? (
            <>
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--ink)]">
                    Closest skin shade
                  </span>
                  <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                    Shade {mst} · {DEPTH_LABELS[depthGroup]}
                  </span>
                </div>
                <div
                  className="grid grid-cols-5 gap-y-3 rounded-[16px] bg-[var(--surface)] p-3.5 shadow-[var(--shadow-card)]"
                  role="group"
                  aria-label="Monk 10-shade skin tone scale"
                >
                  {MONK_SWATCHES.map((swatch) => {
                    const active = swatch.id === mst;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        onClick={() => {
                          void hapticTap("light");
                          setMst(swatch.id);
                          setSource("manual");
                          setIta(undefined);
                          setHueAngle(undefined);
                        }}
                        aria-label={`Shade ${swatch.id}, ${DEPTH_LABELS[swatch.group]}`}
                        aria-pressed={active}
                        className="flex flex-col items-center gap-2 focus:outline-none"
                      >
                        <span
                          className={`h-10 w-10 rounded-full border transition-transform ${
                            active
                              ? "scale-105 border-[var(--ink)] ring-2 ring-[var(--ink)] ring-offset-2 ring-offset-[var(--surface)]"
                              : "border-black/15 hover:scale-105"
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                        <span
                          className={`tabular text-[10px] leading-none ${
                            active
                              ? "font-semibold text-[var(--ink)]"
                              : "text-[var(--ink-muted)]"
                          }`}
                        >
                          {swatch.id}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1.5 flex justify-between px-1 text-[10px] text-[var(--ink-muted)]">
                  <span>1–3 Fair</span>
                  <span>4–5 Wheatish</span>
                  <span>6–7 Brown</span>
                  <span>8–10 Deep</span>
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-[var(--ink)]">
                  Undertone (quick clue)
                </span>
                <div
                  className="grid grid-cols-2 gap-2"
                  role="group"
                  aria-label="Skin undertone"
                >
                  {UNDERTONE_OPTIONS.map((opt) => {
                    const active = opt.id === undertone;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          void hapticTap("light");
                          setUndertone(opt.id);
                        }}
                        aria-pressed={active}
                        className={`rounded-[12px] px-3 py-2.5 text-left transition-colors ${
                          active
                            ? "bg-[var(--ink)] text-[#f6f4ef]"
                            : "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)] hover:bg-[var(--surface-subtle)]"
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div
                          className={`mt-0.5 text-[10.5px] leading-snug ${
                            active ? "text-[#f6f4ef]/80" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          {opt.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {!photoSrc && liveCameraOpen ? (
                <div className="space-y-2.5">
                  <div className="relative aspect-[3/4] max-h-80 w-full overflow-hidden rounded-[18px] bg-[#181816]">
                    <video
                      ref={liveVideoRef}
                      playsInline
                      muted
                      autoPlay
                      className={`h-full w-full object-cover transition-opacity duration-200 ${
                        facingMode === "user" ? "scale-x-[-1]" : ""
                      } ${cameraStatus === "ready" ? "opacity-100" : "opacity-0"}`}
                    />

                    {cameraStatus === "ready" && (
                      <>
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-4">
                          <div
                            aria-hidden="true"
                            className="h-48 w-36 rounded-[50%] border-[1.5px] border-dashed border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.28)]"
                          />
                        </div>
                        <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/55 px-3 py-1 text-[11px] font-medium text-white/95 backdrop-blur-sm">
                          {facingMode === "user"
                            ? "Face a window in daylight"
                            : "Point at inner forearm in daylight"}
                        </span>
                      </>
                    )}

                    {cameraStatus === "loading" && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
                        <Camera className="h-6 w-6" strokeWidth={1.5} />
                        <span className="text-xs">
                          Opening {facingMode === "user" ? "selfie" : "rear"} camera...
                        </span>
                      </div>
                    )}

                    {cameraStatus === "error" && cameraError && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-5 text-center text-white">
                        <Camera className="h-6 w-6 text-white/75" strokeWidth={1.5} />
                        <div className="text-sm font-semibold">
                          {cameraError.title}
                        </div>
                        <p className="max-w-[26ch] text-[11px] leading-relaxed text-white/75">
                          {cameraError.message}
                        </p>
                        <div className="mt-1 flex flex-wrap justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => void startLiveCamera(facingMode)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-medium text-white hover:bg-white/25"
                          >
                            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.7} />
                            Try again
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              stopLiveCamera();
                              setLiveCameraOpen(false);
                              galleryInputRef.current?.click();
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f6f4ef] px-3.5 text-xs font-medium text-[#181816]"
                          >
                            <ImagePlus className="h-3.5 w-3.5" strokeWidth={1.7} />
                            Pick a photo
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => {
                        stopLiveCamera();
                        setLiveCameraOpen(false);
                      }}
                      className="inline-flex h-10 items-center justify-center rounded-full bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink-secondary)] shadow-[var(--shadow-card)] hover:text-[var(--ink)]"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      onClick={captureSelfieFrame}
                      disabled={cameraStatus !== "ready"}
                      aria-label="Capture selfie photo"
                      className="flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[var(--ink)] bg-[var(--surface)] p-1 transition-transform active:scale-95 disabled:opacity-40"
                    >
                      <span className="h-full w-full rounded-full bg-[var(--ink)]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        void hapticTap("light");
                        setFacingMode((prev) =>
                          prev === "user" ? "environment" : "user"
                        );
                      }}
                      aria-label={
                        facingMode === "user"
                          ? "Switch to rear camera"
                          : "Switch to selfie camera"
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] shadow-[var(--shadow-card)] hover:bg-[var(--surface-subtle)]"
                    >
                      <SwitchCamera className="h-4 w-4" strokeWidth={1.7} />
                      Flip
                    </button>
                  </div>

                  <p className="text-center text-[10.5px] text-[var(--ink-muted)]">
                    On-device only · Your photo is never uploaded or saved
                  </p>
                </div>
              ) : !photoSrc ? (
                <div className="card-surface space-y-3 rounded-[16px] p-4 text-center">
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Open your selfie camera or pick a daylight photo, then tap
                    your cheek or inner forearm. Best beside a window without
                    yellow bulbs.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void hapticTap("light");
                        setFacingMode("user");
                        setLiveCameraOpen(true);
                      }}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--ink)] text-xs font-medium text-[#f6f4ef] hover:opacity-90"
                    >
                      <Camera className="h-4 w-4" strokeWidth={1.7} />
                      Open selfie camera
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--paper)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--paper-deep)]"
                    >
                      <ImagePlus className="h-4 w-4" strokeWidth={1.7} />
                      Pick a photo
                    </button>
                  </div>
                  <p className="text-[10.5px] text-[var(--ink-muted)]">
                    On-device only · Your photo is never uploaded or saved
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="relative overflow-hidden rounded-[16px] border border-[var(--rule)] bg-black/5">
                    <button
                      type="button"
                      onClick={handlePhotoClick}
                      aria-label={
                        wbPicking
                          ? "Tap a white wall or paper to fix lighting"
                          : "Tap skin area to sample tone"
                      }
                      className="relative block w-full cursor-crosshair focus:outline-none"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        ref={imageRef}
                        src={photoSrc}
                        alt="Photo for local skin tone check"
                        onLoad={(e) => {
                          try {
                            imageDataRef.current = readImageData(e.currentTarget);
                          } catch {
                            setPhotoError("Could not process that photo.");
                          }
                        }}
                        className="mx-auto max-h-64 w-full object-contain"
                      />
                      {tapPoint && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)]"
                          style={{
                            left: `${tapPoint.x * 100}%`,
                            top: `${tapPoint.y * 100}%`,
                            backgroundColor: sampledHex ?? "transparent",
                          }}
                        />
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                      {wbPicking
                        ? "Tap white paper or wall in photo"
                        : tapPoint
                          ? "Matched — tap another spot to adjust"
                          : "Tap your cheek or inner forearm"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (wbGains && !wbPicking) {
                            setWbGains(null);
                            if (tapPoint) applySampleAt(tapPoint.x, tapPoint.y, null);
                          } else {
                            setWbPicking((v) => !v);
                          }
                        }}
                        className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium transition-colors ${
                          wbPicking || wbGains
                            ? "bg-[var(--ink)] text-[#f6f4ef]"
                            : "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-card)]"
                        }`}
                      >
                        <Sun className="h-3 w-3" strokeWidth={1.8} />
                        {wbPicking
                          ? "Tap white"
                          : wbGains
                            ? "Light fixed · Reset"
                            : "Fix light"}
                      </button>
                      <button
                        type="button"
                        onClick={resetPhoto}
                        aria-label="Clear photo"
                        className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 text-[11px] font-medium text-[var(--ink-secondary)] shadow-[var(--shadow-card)] hover:text-[var(--ink)]"
                      >
                        <RotateCcw className="h-3 w-3" strokeWidth={1.8} />
                        Clear
                      </button>
                    </div>
                  </div>

                  {sampleHint && (
                    <p className="rounded-[10px] bg-[var(--paper-deep)] px-3 py-2 text-[11px] text-[var(--ink-secondary)]">
                      {sampleHint}
                    </p>
                  )}

                  {sampledHex && (
                    <div className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--surface)] px-3 py-2.5 shadow-[var(--shadow-card)]">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-6 w-6 rounded-full border border-black/15"
                          style={{ backgroundColor: sampledHex }}
                          title="Sampled spot"
                        />
                        <span className="text-xs text-[var(--ink-muted)]">→</span>
                        <span
                          className="h-6 w-6 rounded-full border border-[var(--ink)]"
                          style={{ backgroundColor: currentSwatch.hex }}
                          title={`Closest shade: ${currentSwatch.label}`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--ink)]">
                            Shade {mst} · {DEPTH_LABELS[depthGroup]}
                          </div>
                          <div className="text-[10.5px] text-[var(--ink-muted)]">
                            Indoor light can shift results — tweak in Pick shade
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab("manual")}
                        className="shrink-0 text-[11px] font-semibold text-[var(--ink)] underline underline-offset-2"
                      >
                        Adjust
                      </button>
                    </div>
                  )}
                </div>
              )}

              {photoError && (
                <p className="rounded-[10px] bg-[var(--err-bg)] px-3 py-2 text-xs text-[var(--err-ink)]">
                  {photoError}
                </p>
              )}
            </div>
          )}

          {/* Live curated styling guide — explicitly separate from authentic Sanzo book plates */}
          <section
            aria-label="What brightens your skin"
            className="card-surface space-y-3 rounded-[16px] p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="h-5 w-5 shrink-0 rounded-full border border-black/15"
                  style={{ backgroundColor: currentSwatch.hex }}
                />
                <h3 className="text-xs font-semibold text-[var(--ink)]">
                  {guide.title}
                </h3>
              </div>
              <span className="text-[10px] font-medium text-[var(--ink-muted)]">
                Colour guide
              </span>
            </div>

            <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
              {guide.brightenTip}
            </p>

            <div className="space-y-2">
              <div>
                <span className="mb-1 block text-[10.5px] font-medium text-[var(--ink-muted)]">
                  Brightening tops (near your face)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {guide.tops.map((name) => (
                    <span
                      key={name}
                      className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink)]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-[10.5px] font-medium text-[var(--ink-muted)]">
                  Easy trousers &amp; jeans
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {guide.bottoms.map((name) => (
                    <span
                      key={name}
                      className="rounded-full border border-[var(--rule)] px-2.5 py-1 text-[11px] text-[var(--ink-secondary)]"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--ink-muted)]">
                <span className="font-medium text-[var(--ink-secondary)]">
                  Careful near face:
                </span>{" "}
                {guide.avoidNearFace.join(" · ")}
              </p>
            </div>
          </section>
        </div>

        <footer className="space-y-2 border-t border-[var(--rule)] bg-[var(--paper)] px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onSave(buildProfile());
              }}
              className="h-11 flex-1 rounded-[12px] bg-[var(--ink)] text-xs font-semibold text-[#f6f4ef] hover:opacity-90"
            >
              Save my skin tone
            </button>
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onSaveAndBrowse(buildProfile());
              }}
              className="h-11 flex-1 rounded-[12px] bg-[var(--surface)] text-xs font-semibold text-[var(--ink)] shadow-[var(--shadow-card)] hover:bg-[var(--surface-subtle)]"
            >
              See matching combos
            </button>
          </div>
          {initialProfile && (
            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                onClear();
              }}
              className="w-full py-1 text-center text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--err-ink)]"
            >
              Remove saved skin tone
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
