import type { ConnectionStatus, InspectorServer, McpTransport } from "@/lib/inspector/types";

export const INSPECTOR_STORAGE_KEY = "ai-chat-app:inspector";
const MAX_SERVERS = 40;

export type InspectorArchive = {
  activeId: string | null;
  servers: InspectorServer[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function isTransport(value: unknown): value is McpTransport {
  return value === "stdio" || value === "streamable-http";
}

function isStatus(value: unknown): value is ConnectionStatus {
  return value === "connected" || value === "disconnected";
}

function toStored(server: InspectorServer) {
  const connected = server.status === "connected" && Boolean(server.sessionId);
  return {
    id: server.id,
    name: server.name,
    transport: server.transport,
    command: server.command,
    args: server.args,
    cwd: server.cwd,
    url: server.url,
    status: connected ? "connected" : "disconnected",
    ...(connected ? { sessionId: server.sessionId } : {}),
  };
}

function toServer(value: unknown): InspectorServer | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.name !== "string") return null;
  if (!isTransport(value.transport)) return null;
  if (!Array.isArray(value.args) || value.args.some((item) => typeof item !== "string")) return null;
  const sessionId = typeof value.sessionId === "string" && value.sessionId ? value.sessionId : undefined;
  const status = isStatus(value.status) && sessionId ? value.status : "disconnected";
  return {
    id: value.id,
    name: value.name,
    transport: value.transport,
    command: text(value.command),
    args: value.args,
    env: [],
    cwd: text(value.cwd),
    url: text(value.url),
    headers: [],
    status,
    ...(sessionId && status === "connected" ? { sessionId } : {}),
  };
}

export function readInspectorSnapshot() {
  return localStorage.getItem(INSPECTOR_STORAGE_KEY) ?? "";
}

export function parseInspectorArchive(raw: string): InspectorArchive {
  if (!raw) return { activeId: null, servers: [] };
  try {
    const parsed = JSON.parse(raw) as { activeId?: unknown; servers?: unknown };
    if (!Array.isArray(parsed.servers)) return { activeId: null, servers: [] };
    const servers = parsed.servers
      .map(toServer)
      .filter((server): server is InspectorServer => server !== null)
      .slice(0, MAX_SERVERS);
    const activeId =
      typeof parsed.activeId === "string" && servers.some((server) => server.id === parsed.activeId)
        ? parsed.activeId
        : (servers[0]?.id ?? null);
    return { activeId, servers };
  } catch {
    return { activeId: null, servers: [] };
  }
}

export function saveInspectorArchive(archive: InspectorArchive) {
  const payload = {
    activeId: archive.activeId,
    servers: archive.servers.slice(0, MAX_SERVERS).map(toStored),
  };
  try {
    localStorage.setItem(INSPECTOR_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // The browser may reject the write when storage is full or disabled.
  }
}
