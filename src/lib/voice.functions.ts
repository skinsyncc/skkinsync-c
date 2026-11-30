import { createServerFn } from "@tanstack/react-start";
import { transcribeAudio, GatewayError } from "@lovable.dev/ai-gateway";

export const transcribeVoice = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Expected form data");
    const file = d.get("audio");
    if (!(file instanceof Blob) || file.size === 0) throw new Error("No audio");
    if (file.size > 10_000_000) throw new Error("Recording too long");
    const lang = String(d.get("lang") ?? "").slice(0, 5);
    return { file, lang };
  })
  .handler(async ({ data }) => {
    if (!process.env["LOVABLE_API_KEY"]) {
      return { text: "", error: "Voice key not set (LOVABLE_API_KEY). Please type your concerns below." as string | null };
    }
    try {
      const res = await transcribeAudio({
        model: "openai/gpt-transcribe",
        file: data.file,
        response_format: "json",
        prompt: "A person describing their skin concerns, e.g. acne, spots, dryness, redness, dullness.",
        ...(data.lang ? { language: data.lang } : {}),
      });
      const text = typeof res === "string" ? res : (res as { text?: string }).text ?? "";
      return { text: text.trim(), error: null as string | null };
    } catch (e) {
      console.error("transcribe failed", e instanceof GatewayError ? e.code : e);
      return { text: "", error: "Couldn't understand the recording. Try again or type below." };
    }
  });
