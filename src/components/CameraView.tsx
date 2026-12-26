"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  RefreshCw,
  SwitchCamera,
  X,
  Zap,
  ZapOff,
} from "lucide-react";
import {
  classifyCameraError,
  isTorchSupported,
  stopMediaStream,
  type CameraErrorInfo,
} from "@/lib/camera";
import { findClosestColors } from "@/lib/color-matcher";
import { hapticTap } from "@/lib/haptics";
import { sampleRepresentativeColor } from "@/lib/image-processing";

export type CameraCaptureMode = "single" | "combo";

interface CameraViewProps {
  allowComboMode?: boolean;
  initialMode?: CameraCaptureMode;
  onCapture: (imageDataUrl: string, mode: CameraCaptureMode) => void;
  onUploadClick: (mode: CameraCaptureMode) => void;
  onClose: () => void;
}

interface LiveReading {
  hex: string;
  name: string;
  matchHex: string;
}

export function CameraView({
  allowComboMode = true,
  initialMode = "single",
  onCapture,
  onUploadClick,
  onClose,
}: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);

  const [cameraMode, setCameraMode] = useState<CameraCaptureMode>(
    allowComboMode ? initialMode : "single"
  );
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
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

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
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
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 1280 },
          },
          audio: false,
        });

        streamRef.current = stream;
        const track = stream.getVideoTracks()[0] ?? null;
        trackRef.current = track;
        setTorchSupported(mode === "environment" && isTorchSupported(track));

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
    },
    [stopStream]
  );

  useEffect(() => {
    void startCamera(facingMode);
    const handlePageHide = () => stopStream();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopStream();
        onClose();
      }
    };
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("keydown", handleKeyDown);
      stopStream();
    };
  }, [facingMode, startCamera, stopStream, onClose]);

  // Live throttled viewfinder HEX + closest Sanzo colour name (every 350ms)
  useEffect(() => {
    if (status !== "ready" || cameraMode !== "single") return;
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
  }, [status, cameraMode]);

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
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    stopStream();
    onCapture(dataUrl, cameraMode);
  };

  const handleClose = () => {
    stopStream();
    onClose();
  };

  const handleUpload = () => {
    stopStream();
    onUploadClick(cameraMode);
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--viewfinder)] text-[#f6f4ef]">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
          facingMode === "user" ? "scale-x-[-1]" : ""
        } ${status === "ready" ? "opacity-100" : "opacity-0"}`}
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
            {cameraMode === "combo"
              ? "Frame clothes together"
              : "Best accuracy in daylight"}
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
        {status === "ready" && cameraMode === "single" && (
          <>
            <div
              className="pointer-events-none relative flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.55),0_4px_16px_rgba(0,0,0,0.35)]"
              aria-hidden="true"
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/40"
                style={{ backgroundColor: liveReading?.hex ?? "#ffffff" }}
              />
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

        {status === "ready" && cameraMode === "combo" && (
          <div className="pointer-events-none flex w-full max-w-xs flex-col items-center gap-4">
            <div
              className="h-64 w-full rounded-[24px] border-[1.5px] border-dashed border-white/65 shadow-[0_0_0_1px_rgba(0,0,0,0.2)]"
              aria-hidden="true"
            />
            <span className="rounded-full bg-black/65 px-3.5 py-1.5 text-center text-xs text-white/95 backdrop-blur-md">
              Snap shirt, pants, coat or shoes — then tap to pin 1, 2, 3...
            </span>
          </div>
        )}

        {status === "loading" && (
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10">
              <Camera className="h-6 w-6 text-white/80" strokeWidth={1.5} />
            </div>
            <p className="text-sm text-white/80">
              Opening {facingMode === "user" ? "selfie" : "rear"} camera...
            </p>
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
              {allowComboMode && (
                <div
                  className="inline-flex self-start rounded-full bg-white/10 p-1"
                  role="group"
                  aria-label="Camera scan mode"
                >
                  <button
                    type="button"
                    onClick={() => setCameraMode("single")}
                    aria-pressed={cameraMode === "single"}
                    className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                      cameraMode === "single"
                        ? "bg-[#f6f4ef] text-[#181816]"
                        : "text-white/80"
                    }`}
                  >
                    Single Colour
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraMode("combo")}
                    aria-pressed={cameraMode === "combo"}
                    className={`rounded-full px-3.5 py-1 text-xs font-medium transition-colors ${
                      cameraMode === "combo"
                        ? "bg-[#f6f4ef] text-[#181816]"
                        : "text-white/80"
                    }`}
                  >
                    Combo Chooser
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={handleUpload}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#f6f4ef] px-4 text-sm font-medium text-[#181816] transition-opacity hover:opacity-90"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.7} />
                {cameraMode === "combo"
                  ? "Upload photo for Combo Chooser"
                  : "Upload from gallery"}
              </button>
              <button
                type="button"
                onClick={() => void startCamera(facingMode)}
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
        <footer className="safe-bottom relative z-10 flex flex-col items-center gap-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-8 pt-5">
          {allowComboMode && (
            <div
              className="inline-flex rounded-full bg-black/55 p-1 backdrop-blur-md"
              role="group"
              aria-label="Camera scan mode"
            >
              <button
                type="button"
                onClick={() => {
                  void hapticTap("light");
                  setCameraMode("single");
                }}
                aria-pressed={cameraMode === "single"}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  cameraMode === "single"
                    ? "bg-[#f6f4ef] text-[#181816]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Single Colour
              </button>
              <button
                type="button"
                onClick={() => {
                  void hapticTap("light");
                  setCameraMode("combo");
                }}
                aria-pressed={cameraMode === "combo"}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  cameraMode === "combo"
                    ? "bg-[#f6f4ef] text-[#181816]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Combo Chooser
              </button>
            </div>
          )}

          <div className="flex w-full items-center justify-between">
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
              aria-label={
                cameraMode === "combo" ? "Capture combo photo" : "Capture photo"
              }
              className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-[3px] border-white p-1.5 transition-transform duration-150 active:scale-95 disabled:opacity-40"
            >
              <span className="h-full w-full rounded-full bg-white" />
            </button>

            <button
              type="button"
              onClick={() => {
                void hapticTap("light");
                setFacingMode((prev) =>
                  prev === "environment" ? "user" : "environment"
                );
              }}
              aria-label={
                facingMode === "environment"
                  ? "Switch to selfie camera"
                  : "Switch to rear camera"
              }
              className="flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
            >
              <SwitchCamera className="h-5 w-5" strokeWidth={1.6} />
            </button>
          </div>
        </footer>
      )}
    </div>
  );
}
