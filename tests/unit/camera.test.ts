import { describe, expect, it, vi } from "vitest";
import { classifyCameraError, stopMediaStream } from "@/lib/camera";

describe("Camera error handling and track cleanup", () => {
  it("classifies permission denied errors with gallery fallback guidance", () => {
    const info = classifyCameraError({ name: "NotAllowedError" });
    expect(info.kind).toBe("permission-denied");
    expect(info.title).toBe("Camera access denied");
    expect(info.message.toLowerCase()).toContain("gallery");
  });

  it("classifies missing camera errors", () => {
    const info = classifyCameraError({ name: "NotFoundError" });
    expect(info.kind).toBe("not-found");
  });

  it("classifies unsupported MediaDevices errors", () => {
    const info = classifyCameraError({ name: "NotSupportedError" });
    expect(info.kind).toBe("not-supported");
  });

  it("stops every track on a MediaStream when leaving the camera screen", () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const fakeStream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    } as unknown as MediaStream;

    stopMediaStream(fakeStream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  it("safely handles null stream", () => {
    expect(() => stopMediaStream(null)).not.toThrow();
  });
});
