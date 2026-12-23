"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  ImagePlus,
  RefreshCw,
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

interface CameraViewProps {
  onCapture: (imageDataUrl: string) => void;
  onUploadClick: () => void;
  onClose: () => void;
}

export function CameraView({
  onCapture,
  onUploadClick,
  onClose,
}: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorInfo, setErrorInfo] = useState<CameraErrorInfo | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const stopStream = useCallback(() => {
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    trackRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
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
      setErrorInfo(
        classifyCameraError({ name: "NotSupportedError" })
      );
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

  const toggleTorch = async () => {
    const track = trackRef.current;
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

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
    <div className="fixed inset-0 z-40 flex flex-col bg-[var(--viewfinder)] text-[#f6f6f4]">
      <header className="safe-top flex items-center justify-between px-4 pb-3">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close camera"
          className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-white/20 bg-black/30 text-white transition-colors hover:bg-black/50"
        >
          <X className="h-5 w-5" strokeWidth={1.6} />
        </button>

        <span className="text-sm font-medium tracking-tight text-white/90">
          Frame garment in daylight
        </span>

        {torchSupported ? (
          <button
            type="button"
            onClick={toggleTorch}
            aria-label={torchOn ? "Turn flash off" : "Turn flash on"}
            className={`flex h-10 w-10 items-center justify-center rounded-[6px] border transition-colors ${
              torchOn
                ? "border-white bg-white text-[#141414]"
                : "border-white/20 bg-black/30 text-white hover:bg-black/50"
            }`}
          >
            {torchOn ? (
              <Zap className="h-5 w-5" strokeWidth={1.6} />
            ) : (
              <ZapOff className="h-5 w-5" strokeWidth={1.6} />
            )}
          </button>
        ) : (
          <div className="h-10 w-10" aria-hidden="true" />
        )}
      </header>

      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover transition-opacity duration-200 ${
            status === "ready" ? "opacity-100" : "opacity-0"
          }`}
        />

        {status === "ready" && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="h-44 w-44 rounded-[2px] border border-white/75">
              <div className="h-full w-full border border-black/30" />
            </div>
          </div>
        )}

        {status === "loading" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <Camera className="h-7 w-7 text-white/70" strokeWidth={1.5} />
            <p className="text-sm text-white/80">Starting rear camera...</p>
          </div>
        )}

        {status === "error" && errorInfo && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--viewfinder)] px-6 text-center">
            <div className="w-full max-w-sm rounded-[8px] border border-white/15 bg-[#1b1b1a] p-6 text-left">
              <h2 className="text-base font-semibold text-white">
                {errorInfo.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                {errorInfo.message}
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleUpload}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-[6px] bg-white px-4 text-sm font-medium text-[#141414] transition-colors hover:bg-white/90"
                >
                  <ImagePlus className="h-4 w-4" strokeWidth={1.6} />
                  Upload from gallery
                </button>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-[6px] border border-white/20 px-4 text-sm font-medium text-white transition-colors hover:bg-white/10"
                >
                  <RefreshCw className="h-4 w-4" strokeWidth={1.6} />
                  Try camera again
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {status !== "error" && (
        <footer className="safe-bottom flex items-center justify-between bg-[var(--viewfinder)] px-6 pt-4">
          <button
            type="button"
            onClick={handleUpload}
            aria-label="Upload from gallery"
            className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-white/20 text-white transition-colors hover:bg-white/10"
          >
            <ImagePlus className="h-5 w-5" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={handleCapture}
            disabled={status !== "ready"}
            aria-label="Capture photo"
            className="flex h-18 w-18 items-center justify-center rounded-full border-2 border-white p-1.5 transition-transform active:scale-95 disabled:opacity-40"
          >
            <span className="h-full w-full rounded-full bg-white" />
          </button>

          <div className="h-12 w-12" aria-hidden="true" />
        </footer>
      )}
    </div>
  );
}
