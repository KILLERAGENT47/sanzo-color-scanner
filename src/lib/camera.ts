export type CameraErrorKind =
  | "permission-denied"
  | "not-found"
  | "not-supported"
  | "unknown";

export interface CameraErrorInfo {
  kind: CameraErrorKind;
  title: string;
  message: string;
}

export function classifyCameraError(error: unknown): CameraErrorInfo {
  const err = error as { name?: string; message?: string } | undefined;
  const name = err?.name ?? "";

  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return {
      kind: "permission-denied",
      title: "Camera access denied",
      message:
        "Allow camera permission in your browser or device settings, or upload a photo from your gallery instead.",
    };
  }

  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return {
      kind: "not-found",
      title: "No camera found",
      message:
        "This device does not expose a usable camera. Upload an existing photo from your gallery instead.",
    };
  }

  if (name === "NotSupportedError" || name === "TypeError") {
    return {
      kind: "not-supported",
      title: "Camera unavailable",
      message:
        "Live camera preview requires a secure (HTTPS) connection and browser MediaDevices support. Upload a photo instead.",
    };
  }

  return {
    kind: "unknown",
    title: "Could not start camera",
    message:
      err?.message ||
      "Something prevented the camera from starting. Try again or upload a photo from your gallery.",
  };
}

export function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore tracks that are already ended
    }
  }
}

export function isTorchSupported(track: MediaStreamTrack | null): boolean {
  if (!track || typeof track.getCapabilities !== "function") return false;
  const caps = track.getCapabilities() as { torch?: boolean };
  return Boolean(caps && caps.torch);
}
