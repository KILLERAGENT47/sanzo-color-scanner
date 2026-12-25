"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, RefreshCw, X, Zap, ZapOff } from "lucide-react";
import {
  classifyCameraError,
  isTorchSupported,
  stopMediaStream,
  type CameraErrorInfo,
} from "@/lib/camera";
import { findClosestColors } from "@/lib/color-matcher";
import { hapticTap } from "@/lib/haptics";
import { sampleRepresentativeColor } from "@/lib/image-processing";

interface CameraViewProps {
  onCapture: (imageDataUrl: string) => void;
  onUploadClick: () => void;
  onClose: () => void;
}

interface LiveReading {
  hex: string;
  name: string;
  matchHex: string;
}

export function CameraView({
  onCapture,
  onUploadClick,
  onClose,
}: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorInfo, setErrorInfo] = useState<CameraErrorInfo | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [liveReading, setLiveReading] = useState<LiveReading | null>(null);

  const stopStream = useCallback(() => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    trackRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
    setLiveReading(null);
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setStatus("loading");
    setErrorInfo(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setStatus("error");
      setErrorInfo(classifyCameraError({ name: "NotSupportedError" }));
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 1280 },
        },
        audio: false,
      });

      streamRef.current = stream;
      const track = stream.getVideoTracks()[0] ?? null;
      trackRef.current = track;
      setTorchSupported(isTorchSupported(track));

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus("ready");
    } catch (err) {
      stopStream();
      setStatus("error");
      setErrorInfo(classifyCameraError(err));
    }
  }, [stopStream]);

  useEffect(() => {
    void startCamera();
    const handlePageHide = () => stopStream();
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      stopStream();
    };
  }, [startCamera, stopStream]);

  // Live throttled viewfinder HEX + closest Sanzo colour name (every 350ms)
  useEffect(() => {
    if (status !== "ready") return;
    const canvas =
      sampleCanvasRef.current ?? document.createElement("canvas");
    sampleCanvasRef.current = canvas;
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const tick = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth === 0) return;
      try {
        ctx.drawImage(video, 0, 0, 48, 48);
        const img = ctx.getImageData(0, 0, 48, 48);
        const sampled = sampleRepresentativeColor(
          { data: img.data, width: 48, height: 48 },
          { x: 0.35, y: 0.35, width: 0.3, height: 0.3 }
        );
        const top = findClosestColors(sampled.rgb, 1)[0];
        if (top) {
          setLiveReading({
            hex: sampled.hex.toUpperCase(),
            name: top.color.name,
            matchHex: top.color.hex,
          });
        }
      } catch {
        // Ignore transient frame read failures
      }
    };

    tick();
    const timer = window.setInterval(tick, 350);
    return () => window.clearInterval(timer);
  }, [status]);

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
      void hapticTap("light");
    } catch {
      setTorchSupported(false);
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    void hapticTap("medium");
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopStream();
    onCapture(dataUrl);
  };

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const handleUpload = () => {
    stopStream();
    onUploadClick();
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--viewfinder)] text-[#f6f4ef]">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
          status === "ready" ? "opacity-100" : "opacity-0"
        }`}
      />

      <header className="safe-top relative z-10 flex items-center justify-between px-4 pb-3">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close camera"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/65"
        >
          <X className="h-5 w-5" strokeWidth={1.7} />
        </button>

        {status === "ready" && (
          <span className="rounded-full bg-black/45 px-3.5 py-1.5 text-xs font-medium text-white/95">
            Best accuracy in daylight
          </span>
        )}

        {torchSupported ? (
          <button
            type="button"
            onClick={toggleTorch}
            aria-label={torchOn ? "Turn flash off" : "Turn flash on"}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-colors ${
              torchOn
                ? "bg-[#f6f4ef] text-[#181816]"
                : "bg-black/45 text-white hover:bg-black/65"
            }`}
          >
            {torchOn ? (
              <Zap className="h-5 w-5" strokeWidth={1.7} />
            ) : (
              <ZapOff className="h-5 w-5" strokeWidth={1.7} />
            )}
          </button>
        ) : (
          <div className="h-11 w-11" aria-hidden="true" />
        )}
      </header>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5 px-6">
        {status === "ready" && (
          <>
            <div
              className="pointer-events-none relative h-52 w-52"
              aria-hidden="true"
            >
              <span className="absolute left-0 top-0 h-7 w-7 rounded-tl-[8px] border-l-2 border-t-2 border-white" />
              <span className="absolute right-0 top-0 h-7 w-7 rounded-tr-[8px] border-r-2 border-t-2 border-white" />
              <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-[8px] border-b-2 border-l-2 border-white" />
              <span className="absolute bottom-0 right-0 h-7 w-7 rounded-br-[8px] border-b-2 border-r-2 border-white" />
              <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90" />
            </div>

            {liveReading && (
              <div
                aria-live="polite"
                className="flex max-w-xs items-center gap-2.5 rounded-full bg-black/65 py-1.5 pl-1.5 pr-4 text-left backdrop-blur-md"
              >
                <span
                  className="h-7 w-7 shrink-0 rounded-full border border-white/30"
                  style={{ backgroundColor: liveReading.hex }}
                />
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-white">
                    {liveReading.name}
                  </div>
                  <div className="tabular text-[11px] text-white/75">
                    {liveReading.hex}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {status === "loading" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
              <Camera className="h-6 w-6 text-white/80" strokeWidth={1.5} />
            </div>
            <p className="text-sm text-white/80">Opening rear camera...</p>
          </div>
        )}

        {status === "error" && errorInfo && (
          <div className="w-full max-w-sm rounded-[18px] bg-[#1a1a18] p-6 text-left shadow-2xl">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white">
              <Camera className="h-5 w-5" strokeWidth={1.6} />
            </div>
            <h2 className="mt-4 text-lg font-medium text-white">
              {errorInfo.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-white/70">
              {errorInfo.message}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleUpload}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#f6f4ef] px-4 text-sm font-medium text-[#181816] transition-opacity hover:opacity-90"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.7} />
                Upload from gallery
              </button>
              <button
                type="button"
                onClick={() => void startCamera()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
                Try camera again
              </button>
            </div>
          </div>
        )}
      </div>

      {status !== "error" && (
        <footer className="safe-bottom relative z-10 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/35 to-transparent px-8 pt-6">
          <button
            type="button"
            onClick={handleUpload}
            aria-label="Upload from gallery"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={handleCapture}
            disabled={status !== "ready"}
            aria-label="Capture photo"
            className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-[3px] border-white p-1.5 transition-transform duration-150 active:scale-95 disabled:opacity-40"
          >
            <span className="h-full w-full rounded-full bg-white" />
          </button>

          <div className="h-12 w-12" aria-hidden="true" />
        </footer>
      )}
    </div>
  );
}
