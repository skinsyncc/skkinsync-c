import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useVoiceInput } from "@/hooks/use-voice-input";

describe("Voice permission and submission lifecycle", () => {
  beforeEach(() => {
    vi.stubGlobal("isSecureContext", true);
    vi.stubGlobal("MediaRecorder", class { static isTypeSupported() { return true; } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("never starts two microphone requests while permission is pending", async () => {
    const getUserMedia = vi.fn(() => new Promise<MediaStream>(() => {}));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
    const { result } = renderHook(() => useVoiceInput("en", vi.fn(), vi.fn()));
    await act(async () => { void result.current.toggle(); void result.current.toggle(); });
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe("requesting");
  });

  it("allows an audio-file fallback after microphone permission is denied", async () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue(new DOMException("Denied", "NotAllowedError")) } });
    const transcribe = vi.fn().mockResolvedValue({ text: "I have acne", error: null });
    const onText = vi.fn();
    const { result } = renderHook(() => useVoiceInput("en", transcribe, onText));
    await act(async () => { await result.current.toggle(); });
    expect(result.current.needsHelp).toBe(true);
    expect(result.current.phase).toBe("idle");
    await act(async () => { await result.current.attach(new File(["audio"], "voice.m4a", { type: "audio/mp4" })); });
    expect(onText).toHaveBeenCalledWith("I have acne");
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe("idle");
  });

  it("releases a microphone granted after the page unmounts", async () => {
    let grant: ((stream: MediaStream) => void) | undefined;
    const stop = vi.fn();
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => new Promise<MediaStream>((resolve) => { grant = resolve; }) } });
    const { result, unmount } = renderHook(() => useVoiceInput("en", vi.fn(), vi.fn()));
    await act(async () => { void result.current.toggle(); });
    unmount();
    grant?.({ getTracks: () => [{ stop }] } as unknown as MediaStream);
    await waitFor(() => expect(stop).toHaveBeenCalledTimes(1));
  });
});