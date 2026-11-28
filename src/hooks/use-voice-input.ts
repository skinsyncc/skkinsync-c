import { useCallback, useEffect, useRef, useState } from "react";
import { audioExtension, microphoneError, recordingMimeType } from "@/lib/voice";

type Transcribe = (options: { data: FormData }) => Promise<{ text: string; error: string | null }>;

export function useVoiceInput(lang: string, transcribe: Transcribe, onText: (text: string) => void) {
  const [phase, setPhase] = useState<"idle" | "requesting" | "recording" | "transcribing">("idle");
  const [message, setMessage] = useState("");
  const [needsHelp, setNeedsHelp] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);
  const mounted = useRef(true);

  const release = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (recorder.current) {
        recorder.current.onstop = null;
        recorder.current.onerror = null;
        if (recorder.current.state !== "inactive") recorder.current.stop();
      }
      release();
    };
  }, [release]);

  const submit = async (file: File) => {
    if (!file.size) { setMessage("Didn't hear anything. Please try again."); return; }
    if (file.size > 10_000_000) { setMessage("Recording is too large. Choose one under 10 MB."); return; }
    active.current = true;
    setPhase("transcribing"); setMessage("Understanding…"); setNeedsHelp(false);
    const data = new FormData();
    data.append("audio", file);
    data.append("lang", lang.split("-")[0] ?? "");
    try {
      const result = await transcribe({ data });
      if (!mounted.current) return;
      if (result.error || !result.text) setMessage(result.error ?? "Didn't catch that. Please try again.");
      else { onText(result.text); setMessage("Captured ✓"); }
    } catch {
      if (mounted.current) setMessage("Couldn't send your recording. Check your internet connection, then try again.");
    } finally {
      active.current = false;
      if (mounted.current) setPhase("idle");
    }
  };

  const attach = async (file: File) => {
    if (active.current) return;
    await submit(file);
  };

  const toggle = async () => {
    const current = recorder.current;
    if (current?.state === "recording") { current.stop(); return; }
    if (active.current) return;
    setNeedsHelp(false); setMessage("");
    const policy = (document as Document & { permissionsPolicy?: { allowsFeature: (feature: string) => boolean }; featurePolicy?: { allowsFeature: (feature: string) => boolean } }).permissionsPolicy ?? (document as Document & { featurePolicy?: { allowsFeature: (feature: string) => boolean } }).featurePolicy;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined" || policy?.allowsFeature("microphone") === false) {
      setNeedsHelp(true);
      setMessage(!window.isSecureContext ? "Voice needs a secure website. Open SkinSync in your browser, or attach a recording." : "Microphone recording isn't available here. Open SkinSync in your browser, or attach a recording.");
      return;
    }
    active.current = true; setPhase("requesting"); setMessage("Waiting for microphone permission…");
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { media.getTracks().forEach((track) => track.stop()); active.current = false; return; }
      stream.current = media;
      const mimeType = recordingMimeType((type) => typeof MediaRecorder.isTypeSupported === "function" && MediaRecorder.isTypeSupported(type));
      const rec = mimeType ? new MediaRecorder(media, { mimeType }) : new MediaRecorder(media);
      const chunks: Blob[] = [];
      recorder.current = rec;
      rec.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      rec.onerror = () => {
        rec.onstop = null;
        if (rec.state !== "inactive") rec.stop();
        release(); active.current = false; setPhase("idle"); setNeedsHelp(true);
        setMessage("Recording was interrupted. Try again or attach a recording.");
      };
      rec.onstop = () => {
        const type = rec.mimeType || chunks[0]?.type || mimeType || "audio/webm";
        release(); active.current = false; setPhase("idle");
        const blob = new Blob(chunks, { type });
        void submit(new File([blob], `voice.${audioExtension(type)}`, { type }));
      };
      rec.start(); setPhase("recording"); setMessage("");
      timer.current = setTimeout(() => { if (rec.state === "recording") rec.stop(); }, 15000);
    } catch (error) {
      release(); active.current = false; setPhase("idle"); setNeedsHelp(true);
      setMessage(microphoneError(error, window.self !== window.top));
    }
  };

  return { phase, message, needsHelp, toggle, attach };
}