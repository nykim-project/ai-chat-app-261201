import {
  consumeStream,
  convertToModelMessages,
  stepCountIs,
  streamText,
  type UIMessage,
} from "ai";

import { mapChatError } from "@/lib/ai/map-error";
import { resolveModel } from "@/lib/ai/models";
import { chatErrors } from "@/lib/chat/errors";
import { mcpToolSet, parseChatServers } from "@/lib/chat/mcp-tools";
import { isEffortId } from "@/lib/chat/models";
import type { ProviderId } from "@/lib/chat/providers";
import { canDraw, drawImageResponse } from "@/lib/chat/native-image";
import { parseDisabledTools } from "@/lib/chat/tool-switches";

const MAX_MESSAGES = 40;
const MAX_CHARS = 16_000;

function jsonError(error: { status: number; code: string; message: string }) {
  return Response.json(
    { code: error.code, message: error.message },
    { status: error.status },
  );
}

function sanitizeMessages(input: unknown): UIMessage[] | null {
  if (!Array.isArray(input)) return null;

  const messages: UIMessage[] = [];

  for (const item of input.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== "object") return null;

    const role = (item as { role?: unknown }).role;
    if (role !== "user" && role !== "assistant") continue;

    const parts = (item as { parts?: unknown }).parts;
    if (!Array.isArray(parts)) return null;

    const text = parts
      .filter(
        (part): part is { type: "text"; text: string } =>
          !!part &&
          typeof part === "object" &&
          (part as { type?: unknown }).type === "text" &&
          typeof (part as { text?: unknown }).text === "string",
      )
      .map((part) => part.text)
      .join("")
      .slice(0, MAX_CHARS)
      .trim();

    if (!text) continue;

    const idValue = (item as { id?: unknown }).id;
    messages.push({
      id: typeof idValue === "string" ? idValue : crypto.randomUUID(),
      role,
      parts: [{ type: "text", text }],
    });
  }

  return messages;
}

function chatSystem({
  hasTools,
  reachable,
  requested,
  wantsImage,
}: {
  hasTools: boolean;
  reachable: boolean;
  requested: boolean;
  wantsImage: boolean;
}) {
  const lines: string[] = [];
  if (hasTools) {
    lines.push(
      "켜져 있는 MCP 도구만 사용할 수 있습니다. 필요한 경우에만 호출하고, 도구 결과를 바탕으로 최종 답을 한국어로 작성하세요. 도구 결과를 지어내지 마세요.",
    );
  } else if (requested && !reachable) {
    lines.push("MCP 연결이 없습니다. 인스펙터에서 서버를 다시 연결해야 한다고 짧게 알려 주세요.");
  } else if (requested) {
    lines.push("MCP 도구는 모두 꺼져 있습니다. 도구를 호출하지 말고 일반 대화로 답하세요.");
  }
  if (wantsImage) {
    lines.push(
      "그림 요청입니다. 텍스트 아트, 코드 블록, 자리표시자로 대신하지 말고 응답에 실제 이미지를 포함하세요. 도구 연결 상태는 언급하지 마세요.",
    );
  }
  return lines.length > 0 ? lines.join(" ") : undefined;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(chatErrors.invalidRequest);
  }

  const modelId = (body as { model?: unknown }).model;
  const effort = (body as { effort?: unknown }).effort;
  if (typeof modelId !== "string" || !isEffortId(effort)) {
    return jsonError(chatErrors.invalidRequest);
  }

  const messages = sanitizeMessages((body as { messages?: unknown }).messages);
  if (!messages) return jsonError(chatErrors.invalidRequest);
  if (messages.length === 0 || messages.at(-1)?.role !== "user") {
    return jsonError(chatErrors.empty);
  }

  const resolved = resolveModel(modelId);
  if (!resolved.ok) {
    return jsonError({ ...resolved.error, status: resolved.status });
  }
  if (!resolved.efforts.includes(effort)) {
    return jsonError(chatErrors.invalidRequest);
  }

  const servers = parseChatServers((body as { servers?: unknown }).servers);
  const disabled = parseDisabledTools((body as { disabledTools?: unknown }).disabledTools);
  const latest = messages.at(-1);
  const latestText =
    latest?.parts
      .filter((part): part is { type: "text"; text: string } => part.type === "text")
      .map((part) => part.text)
      .join("") ?? "";
  const wantsImage = /이미지|그림|그려|사진|illustration|\bimage\b|\bpicture\b|\bdraw\b/i.test(latestText);
  if (wantsImage && canDraw(resolved.provider)) {
    try {
      return await drawImageResponse(resolved.provider, latestText, request.signal);
    } catch (error) {
      if (resolved.provider !== "gemini") return jsonError(mapChatError(error));
    }
  }
  const nativeImage = wantsImage && resolved.provider === "gemini";
  const { tools, reachable } = nativeImage
    ? { tools: {}, reachable: false }
    : await mcpToolSet(servers, disabled);
  const hasTools = Object.keys(tools).length > 0;
  const system = chatSystem({
    hasTools,
    reachable,
    requested: servers.length > 0 && !nativeImage,
    wantsImage,
  });

  const result = streamText({
    model: resolved.model,
    reasoning: effort,
    ...(system ? { system } : {}),
    ...(nativeImage
      ? {
          providerOptions: {
            google: {
              responseModalities: ["TEXT", "IMAGE"],
              imageConfig: { personGeneration: "ALLOW_ALL" },
              safetySettings: [
                { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_ONLY_HIGH" },
                { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_ONLY_HIGH" },
              ],
            },
          },
        }
      : {}),
    messages: await convertToModelMessages(messages),
    abortSignal: request.signal,
    ...(hasTools ? { tools, stopWhen: stepCountIs(5) } : {}),
  });

  return result.toUIMessageStreamResponse({
    consumeSseStream: consumeStream,
    onError: (error) => {
      const mapped = mapChatError(error);
      console.error("[chat]", resolved.provider satisfies ProviderId, mapped.code, mapped.status);
      return mapped.message;
    },
  });
}
