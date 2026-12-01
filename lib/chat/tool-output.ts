const TEXT_LIMIT = 8_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clip(text: string) {
  const trimmed = text.trim();
  if (trimmed.length <= TEXT_LIMIT) return trimmed;
  return `${trimmed.slice(0, TEXT_LIMIT)}…`;
}

export type ToolCardPayload = {
  ok: boolean;
  text: string;
};

export function toolCardPayload(value: unknown): ToolCardPayload {
  if (!isRecord(value)) {
    return { ok: true, text: clip(value == null ? "" : String(value)) };
  }

  const chunks: string[] = [];
  if (Array.isArray(value.content)) {
    for (const item of value.content) {
      if (!isRecord(item)) continue;
      if (item.type === "text" && typeof item.text === "string") {
        chunks.push(item.text);
        continue;
      }
      if (item.type === "image") {
        const mime = typeof item.mimeType === "string" ? item.mimeType : "image";
        chunks.push(`[${mime} 이미지]`);
        continue;
      }
      if (item.type === "resource" && isRecord(item.resource)) {
        if (typeof item.resource.text === "string") chunks.push(item.resource.text);
        else chunks.push(`[리소스 ${typeof item.resource.uri === "string" ? item.resource.uri : ""}]`);
      }
    }
  }

  if (chunks.length === 0 && value.structuredContent !== undefined) {
    try {
      chunks.push(JSON.stringify(value.structuredContent));
    } catch {
      chunks.push("결과를 표시하지 못했습니다.");
    }
  }

  if (chunks.length === 0) {
    try {
      chunks.push(JSON.stringify(value));
    } catch {
      chunks.push("결과를 표시하지 못했습니다.");
    }
  }

  return { ok: value.isError !== true, text: clip(chunks.join("\n")) };
}
