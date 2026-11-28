import { describe, expect, it } from "vitest";
import { audioExtension, recordingMimeType } from "@/lib/voice";

describe("Cross-browser recording", () => {
  it("selects MP4 when Safari only supports MP4", () => {
    expect(recordingMimeType((type) => type === "audio/mp4")).toBe("audio/mp4");
    expect(audioExtension("audio/mp4")).toBe("m4a");
  });
  it("selects WebM Opus when Chrome supports it", () => {
    expect(recordingMimeType((type) => type.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
  });
  it("selects Ogg for a recorder supporting only Ogg", () => {
    expect(recordingMimeType((type) => type.startsWith("audio/ogg"))).toBe("audio/ogg;codecs=opus");
    expect(audioExtension("audio/ogg;codecs=opus")).toBe("ogg");
  });
  it("uses browser default if explicit formats are not advertised", () => {
    expect(recordingMimeType(() => false)).toBeUndefined();
  });
});