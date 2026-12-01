import type { KeyValue, McpTransport, ServerDraft } from "@/lib/inspector/types";

type Parsed =
  | { ok: true; servers: ServerDraft[] }
  | { ok: false; error: string };

type PairResult =
  | { ok: true; pairs: KeyValue[] }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(name: string, message: string): Parsed {
  return { ok: false, error: name ? `${name}: ${message}` : message };
}

function pairMap(pairs: KeyValue[]) {
  const map = Object.create(null) as Record<string, string>;
  let count = 0;
  for (const pair of pairs) {
    if (!pair.key) continue;
    map[pair.key] = pair.value;
    count += 1;
  }
  return count > 0 ? map : undefined;
}

function cleanPairs(pairs: KeyValue[], label: string): PairResult {
  const next: KeyValue[] = [];
  const seen = new Set<string>();
  for (const pair of pairs) {
    const key = pair.key.trim();
    if (!key && !pair.value) continue;
    if (!key) return { ok: false, error: `${label} 이름을 입력하세요.` };
    if (seen.has(key)) return { ok: false, error: `${label} 이름이 중복되었습니다.` };
    seen.add(key);
    next.push({ id: pair.id, key, value: pair.value });
  }
  return { ok: true, pairs: next };
}

export function createDraft(): ServerDraft {
  return {
    name: "",
    transport: "stdio",
    command: "",
    args: [],
    env: [],
    cwd: "",
    url: "",
    headers: [],
  };
}

export function normalizeDraft(
  input: {
    name: string;
    transport: McpTransport;
    command: string;
    argsText: string;
    env: KeyValue[];
    cwd: string;
    url: string;
    headers: KeyValue[];
  },
  takenNames: string[],
): Parsed {
  const name = input.name.trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "이름을 입력하세요." };
  if (name.length > 128) return { ok: false, error: "이름은 128자까지 입력할 수 있습니다." };
  if (takenNames.includes(name)) return { ok: false, error: "같은 이름의 서버가 있습니다." };

  const env = cleanPairs(input.env, "환경 변수");
  if (!env.ok) return env;
  const headers = cleanPairs(input.headers, "헤더");
  if (!headers.ok) return headers;

  const args = input.argsText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const command = input.command.trim();
  const cwd = input.cwd.trim();
  const url = input.url.trim();

  if (input.transport === "stdio") {
    if (!command) return { ok: false, error: "명령을 입력하세요." };
  } else {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return { ok: false, error: "URL 형식이 아닙니다." };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, error: "http 또는 https URL이어야 합니다." };
    }
  }

  return {
    ok: true,
    servers: [
      {
        name,
        transport: input.transport,
        command,
        args,
        env: env.pairs,
        cwd,
        url,
        headers: headers.pairs,
      },
    ],
  };
}

function readStringMap(value: unknown, label: string): PairResult {
  if (value === undefined) return { ok: true, pairs: [] };
  if (!isRecord(value)) return { ok: false, error: `${label}는 객체여야 합니다.` };
  const pairs: KeyValue[] = [];
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return { ok: false, error: `${label} 값은 문자열이어야 합니다.` };
    pairs.push({ id: crypto.randomUUID(), key, value: entry });
  }
  return { ok: true, pairs };
}

function readArgs(value: unknown): { ok: true; args: string[] } | { ok: false; error: string } {
  if (value === undefined) return { ok: true, args: [] };
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    return { ok: false, error: "args는 문자열 배열이어야 합니다." };
  }
  return { ok: true, args: value };
}

function transportOf(entry: Record<string, unknown>): McpTransport | "sse" | "unknown" | null {
  const type = typeof entry.type === "string" ? entry.type : "";
  if (type === "stdio") return "stdio";
  if (type === "http" || type === "streamable-http" || type === "streamable_http") return "streamable-http";
  if (type === "sse") return "sse";
  if (type) return "unknown";
  const hasCommand = typeof entry.command === "string";
  const hasUrl = typeof entry.url === "string";
  if (hasCommand && hasUrl) return "unknown";
  if (hasCommand) return "stdio";
  if (hasUrl) return "streamable-http";
  return null;
}

function readServer(name: string, value: unknown): Parsed {
  if (!isRecord(value)) return fail(name, "서버 설정은 객체여야 합니다.");
  const transport = transportOf(value);
  if (transport === "sse" || transport === "unknown") {
    return fail(name, "stdio 또는 Streamable HTTP만 가져올 수 있습니다.");
  }
  if (!transport) return fail(name, "command 또는 url이 필요합니다.");

  const args = readArgs(value.args);
  if (!args.ok) return fail(name, args.error);
  const env = readStringMap(value.env, "env");
  if (!env.ok) return fail(name, env.error);
  const headers = readStringMap(value.headers, "headers");
  if (!headers.ok) return fail(name, headers.error);
  if (value.cwd !== undefined && typeof value.cwd !== "string") return fail(name, "cwd는 문자열이어야 합니다.");
  if (value.command !== undefined && typeof value.command !== "string") {
    return fail(name, "command는 문자열이어야 합니다.");
  }
  if (value.url !== undefined && typeof value.url !== "string") {
    return fail(name, "url은 문자열이어야 합니다.");
  }

  const draft: ServerDraft = {
    name,
    transport,
    command: typeof value.command === "string" ? value.command.trim() : "",
    args: args.args,
    env: env.pairs,
    cwd: typeof value.cwd === "string" ? value.cwd.trim() : "",
    url: typeof value.url === "string" ? value.url.trim() : "",
    headers: headers.pairs,
  };

  if (transport === "stdio" && !draft.command) return fail(name, "command가 필요합니다.");
  if (transport === "streamable-http") {
    try {
      const url = new URL(draft.url);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        return fail(name, "http 또는 https URL이어야 합니다.");
      }
    } catch {
      return fail(name, "url 형식이 아닙니다.");
    }
  }

  return { ok: true, servers: [draft] };
}

export function parseMcpConfig(raw: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    return { ok: false, error: "JSON 형식이 아닙니다." };
  }
  if (!isRecord(data)) return { ok: false, error: "설정은 객체여야 합니다." };

  const table = isRecord(data.mcpServers) ? data.mcpServers : isRecord(data.servers) ? data.servers : null;
  if (!table) return { ok: false, error: "mcpServers 객체가 필요합니다." };

  const servers: ServerDraft[] = [];
  const seen = new Set<string>();
  for (const [key, value] of Object.entries(table)) {
    const name = key.trim().replace(/\s+/g, " ");
    if (!name) return { ok: false, error: "서버 이름이 비어 있습니다." };
    if (name.length > 128) return fail(name, "이름은 128자까지 입력할 수 있습니다.");
    if (seen.has(name)) return fail(name, "이름이 중복되었습니다.");
    seen.add(name);
    const server = readServer(name, value);
    if (!server.ok) return server;
    servers.push(server.servers[0]);
  }
  if (servers.length === 0) return { ok: false, error: "가져올 서버가 없습니다." };
  return { ok: true, servers };
}

function stdioEntry(server: ServerDraft) {
  const entry = Object.create(null) as Record<string, unknown>;
  entry.type = "stdio";
  entry.command = server.command;
  if (server.args.length > 0) entry.args = server.args;
  const env = pairMap(server.env);
  if (env) entry.env = env;
  if (server.cwd) entry.cwd = server.cwd;
  return entry;
}

function httpEntry(server: ServerDraft) {
  const entry = Object.create(null) as Record<string, unknown>;
  entry.type = "streamable-http";
  entry.url = server.url;
  const headers = pairMap(server.headers);
  if (headers) entry.headers = headers;
  return entry;
}

export function serializeMcpConfig(servers: ServerDraft[]) {
  const mcpServers = Object.create(null) as Record<string, unknown>;
  for (const server of servers) {
    mcpServers[server.name] = server.transport === "stdio" ? stdioEntry(server) : httpEntry(server);
  }
  return `${JSON.stringify({ mcpServers }, null, 2)}\n`;
}
