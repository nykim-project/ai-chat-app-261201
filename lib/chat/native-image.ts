import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { consumeStream, createUIMessageStream, createUIMessageStreamResponse, generateImage } from "ai";

import type { ProviderId } from "@/lib/chat/providers";

const imageModelIds: Partial<Record<ProviderId, string>> = {
  gemini: "gemini-2.5-flash-image",
  openai: "gpt-image-2",
};

export function canDraw(provider: ProviderId) {
  return imageModelIds[provider] != null;
}

export async function drawImageResponse(provider: ProviderId, prompt: string, signal: AbortSignal) {
  const modelId = imageModelIds[provider];
  const key =
    provider === "openai" ? process.env.OPENAI_API_KEY?.trim() : process.env.GEMINI_API_KEY?.trim();
  if (!modelId || !key) throw new Error("image");

  const model =
    provider === "openai"
      ? createOpenAI({ apiKey: key }).image(modelId)
      : createGoogle({ apiKey: key }).image(modelId);
  const result = await generateImage({
    model,
    prompt,
    n: 1,
    abortSignal: signal,
  });
  const file = result.image;
  const url = `data:${file.mediaType};base64,${file.base64}`;
  const stream = createUIMessageStream({
    execute({ writer }) {
      const id = "caption";
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: "요청한 그림입니다." });
      writer.write({ type: "text-end", id });
      writer.write({ type: "file", url, mediaType: file.mediaType });
    },
  });

  return createUIMessageStreamResponse({
    stream,
    consumeSseStream: consumeStream,
  });
}
