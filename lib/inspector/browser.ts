import type { InspectorPrompt, InspectorResource, InspectorResult, InspectorServer, InspectorTool } from "@/lib/inspector/types";

export type InspectorCatalog = {
  tools: InspectorTool[];
  resources: InspectorResource[];
  prompts: InspectorPrompt[];
};

function pairs(entries: { key: string; value: string }[]) {
  return Object.fromEntries(entries.filter((entry) => entry.key).map((entry) => [entry.key, entry.value]));
}

async function send(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = undefined;
  }
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
        ? data.message
        : "MCP 서버에 연결하지 못했습니다.";
    throw new Error(message);
  }
  return data;
}

export async function openSession(server: InspectorServer) {
  const data = await send("/api/inspector/sessions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      transport: server.transport,
      command: server.command,
      args: server.args,
      env: pairs(server.env),
      cwd: server.cwd,
      url: server.url,
      headers: pairs(server.headers),
    }),
  });
  if (typeof data !== "object" || data === null || !("sessionId" in data) || typeof data.sessionId !== "string") {
    throw new Error("MCP 서버에 연결하지 못했습니다.");
  }
  return data.sessionId;
}

export async function closeSession(sessionId: string) {
  await send(`/api/inspector/sessions/${sessionId}`, { method: "DELETE" });
}

export async function fetchCatalog(sessionId: string): Promise<InspectorCatalog> {
  const [tools, resources, prompts] = await Promise.all([
    fetchTools(sessionId),
    fetchResources(sessionId),
    fetchPrompts(sessionId),
  ]);
  return { tools, resources, prompts };
}

export async function fetchTools(sessionId: string) {
  const data = await send(`/api/inspector/sessions/${sessionId}/tools`);
  if (typeof data !== "object" || data === null || !("tools" in data) || !Array.isArray(data.tools)) {
    throw new Error("도구 목록을 가져오지 못했습니다.");
  }
  return data.tools as InspectorTool[];
}

export async function fetchResources(sessionId: string) {
  const data = await send(`/api/inspector/sessions/${sessionId}/resources`);
  if (typeof data !== "object" || data === null || !("resources" in data) || !Array.isArray(data.resources)) {
    throw new Error("리소스 목록을 가져오지 못했습니다.");
  }
  return data.resources as InspectorResource[];
}

export async function fetchPrompts(sessionId: string) {
  const data = await send(`/api/inspector/sessions/${sessionId}/prompts`);
  if (typeof data !== "object" || data === null || !("prompts" in data) || !Array.isArray(data.prompts)) {
    throw new Error("프롬프트 목록을 가져오지 못했습니다.");
  }
  return data.prompts as InspectorPrompt[];
}

export async function runTool(sessionId: string, name: string, args: Record<string, unknown>) {
  const data = await send(`/api/inspector/sessions/${sessionId}/tools`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, arguments: args }),
  });
  return readResult(data);
}

export async function readResource(sessionId: string, uri: string) {
  const data = await send(`/api/inspector/sessions/${sessionId}/resources`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ uri }),
  });
  return readResult(data);
}

export async function getPrompt(sessionId: string, name: string, args: Record<string, string>) {
  const data = await send(`/api/inspector/sessions/${sessionId}/prompts`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, arguments: args }),
  });
  return readResult(data);
}

function readResult(data: unknown): InspectorResult {
  if (
    typeof data !== "object" ||
    data === null ||
    !("body" in data) ||
    typeof data.body !== "string" ||
    !("tone" in data) ||
    (data.tone !== "idle" && data.tone !== "error")
  ) {
    throw new Error("결과를 표시하지 못했습니다.");
  }
  return { tone: data.tone, body: data.body };
}
