export const VOICE_URL = "https://skkinsync.lovable.app";

export function recordingMimeType(supported: (type: string) => boolean) {
  return ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"].find(supported);
}

export function audioExtension(type: string) {
  if (type.includes("mp4") || type.includes("m4a")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("wav")) return "wav";
  if (type.includes("mpeg") || type.includes("mp3")) return "mp3";
  return "webm";
}

export function microphoneError(error: unknown, embedded: boolean) {
  const name = error && typeof error === "object" && "name" in error ? String(error.name) : "";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No microphone found. Connect a microphone or attach a voice recording.";
  if (name === "NotReadableError" || name === "TrackStartError") return "Your microphone is busy. Close other calls or recording apps, then try again.";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return embedded
      ? "This preview may block microphone access. Open SkinSync in your browser, or attach a voice recording here."
      : "Microphone permission is off. Allow Microphone in this site's browser settings and your device's app permissions, then try again.";
  }
  return "Recording couldn't start. Try again or attach a voice recording.";
}