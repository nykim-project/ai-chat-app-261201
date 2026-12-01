import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/client/stdio";

import { inspectorErrors, mapInspectorError, type InspectorFailure } from "@/lib/inspector/errors";
import type { InspectorPrompt, InspectorResource, InspectorResult, InspectorTool } from "@/lib/inspector/types";

type ConnectConfig = {
  transport: "stdio" | "streamable-http";
  command: string;
  args: string[];
  env: Record<string, string>;
  cwd: string;
  url: string;
  headers: Record<string, string>;
};

type HeldSession = {
  client: Client;
  transport: { onclose?: () => void };
  close: () => Promise<void>;
};

type Success<T> = { ok: true; value: T };
type Failure = { ok: false; error: InspectorFailure };
type Outcome<T> = Success<T> | Failure;

const sessions = new Map<string, HeldSession>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringMap(value: unknown): Record<string, string> | null {
  if (value === undefined) return {};
  if (!isRecord(value)) return null;
  const map: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return null;
    map[key] = entry;
  }
  return map;
}

function parseConnect(input: unknown): Outcome<ConnectConfig> {
  if (!isRecord(input)) return { ok: false, error: inspectorErrors.invalid };
  const args = input.args === undefined ? [] : input.args;
  if (!Array.isArray(args) || args.some((item) => typeof item !== "string")) {
    return { ok: false, error: inspectorErrors.invalid };
  }
  const env = stringMap(input.env);
  const headers = stringMap(input.headers);
  if (!env || !headers) return { ok: false, error: inspectorErrors.invalid };
  const command = typeof input.command === "string" ? input.command.trim() : "";
  const cwd = typeof input.cwd === "string" ? input.cwd.trim() : "";
  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (args.length > 64 || args.some((item) => item.length > 4000)) {
    return { ok: false, error: inspectorErrors.invalid };
  }
  if (Object.keys(env).length > 64 || Object.keys(headers).length > 64) {
    return { ok: false, error: inspectorErrors.invalid };
  }
  if (command.length > 1000 || cwd.length > 1000 || url.length > 2000) {
    return { ok: false, error: inspectorErrors.invalid };
  }
  if (input.transport === "stdio") {
    if (!command) return { ok: false, error: inspectorErrors.invalid };
    return { ok: true, value: { transport: "stdio", command, args, env, cwd, url, headers } };
  }
  if (input.transport !== "streamable-http") return { ok: false, error: inspectorErrors.invalid };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, error: inspectorErrors.invalid };
    }
  } catch {
    return { ok: false, error: inspectorErrors.invalid };
  }
  return { ok: true, value: { transport: "streamable-http", command, args, env, cwd, url, headers } };
}

function secretsOf(config: ConnectConfig) {
  return [...config.args, ...Object.values(config.env), ...Object.values(config.headers)];
}

async function connect(config: ConnectConfig): Promise<HeldSession> {
  const client = new Client({ name: "ai-chat-app", version: "0.1.0" });
  if (config.transport === "stdio") {
    const transport = new StdioClientTransport({
      command: config.command,
      args: config.args,
      cwd: config.cwd || undefined,
      env: { ...getDefaultEnvironment(), ...config.env },
    });
    try {
      await client.connect(transport);
    } catch (error) {
      await transport.close().catch(() => undefined);
      throw error;
    }
    return { client, transport, close: () => client.close() };
  }

  const transport = new StreamableHTTPClientTransport(new URL(config.url), {
    requestInit: { headers: config.headers },
  });
  try {
    await client.connect(transport);
  } catch (error) {
    await transport.close().catch(() => undefined);
    throw error;
  }
  return {
    client,
    transport,
    close: async () => {
      await transport.terminateSession().catch(() => undefined);
      await client.close();
    },
  };
}

function missing(): Failure {
  return { ok: false, error: inspectorErrors.notFound };
}

function fail(error: unknown): Failure {
  return { ok: false, error: mapInspectorError(error) };
}

export async function openInspectorSession(input: unknown): Promise<Outcome<string>> {
  const parsed = parseConnect(input);
  if (!parsed.ok) return parsed;
  try {
    const held = await connect(parsed.value);
    const id = crypto.randomUUID();
    held.transport.onclose = () => {
      if (sessions.get(id) === held) sessions.delete(id);
    };
    sessions.set(id, held);
    return { ok: true, value: id };
  } catch (error) {
    return { ok: false, error: mapInspectorError(error, secretsOf(parsed.value)) };
  }
}

export async function closeInspectorSession(id: string) {
  const held = sessions.get(id);
  if (!held) return;
  sessions.delete(id);
  await held.close().catch(() => undefined);
}

function pretty(value: unknown): InspectorResult {
  try {
    const failed =
      isRecord(value) && "isError" in value && value.isError === true;
    return { tone: failed ? "error" : "idle", body: JSON.stringify(value, null, 2) };
  } catch {
    return { tone: "error", body: "결과를 표시하지 못했습니다." };
  }
}

export async function listSessionTools(id: string): Promise<Outcome<InspectorTool[]>> {
  const held = sessions.get(id);
  if (!held) return missing();
  try {
    const { tools } = await held.client.listTools();
    return {
      ok: true,
      value: tools.map((tool) => ({
        name: tool.name,
        ...(tool.description ? { description: tool.description } : {}),
        ...(tool.inputSchema ? { inputSchema: tool.inputSchema } : {}),
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

async function invokeSessionTool(
  id: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Outcome<unknown>> {
  const held = sessions.get(id);
  if (!held) return missing();
  if (!name.trim() || name.length > 200) return { ok: false, error: inspectorErrors.invalid };
  try {
    return { ok: true, value: await held.client.callTool({ name, arguments: args }) };
  } catch (error) {
    return fail(error);
  }
}

export async function callSessionTool(
  id: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Outcome<InspectorResult>> {
  const called = await invokeSessionTool(id, name, args);
  if (!called.ok) return called;
  return { ok: true, value: pretty(called.value) };
}

export async function callSessionToolRaw(id: string, name: string, args: Record<string, unknown>) {
  return invokeSessionTool(id, name, args);
}

export async function listSessionResources(id: string): Promise<Outcome<InspectorResource[]>> {
  const held = sessions.get(id);
  if (!held) return missing();
  try {
    const { resources } = await held.client.listResources();
    return {
      ok: true,
      value: resources.map((resource) => ({
        uri: resource.uri,
        name: resource.name,
        ...(resource.description ? { description: resource.description } : {}),
        ...(resource.mimeType ? { mimeType: resource.mimeType } : {}),
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function readSessionResource(id: string, uri: string): Promise<Outcome<InspectorResult>> {
  const held = sessions.get(id);
  if (!held) return missing();
  try {
    const result = await held.client.readResource({ uri });
    return { ok: true, value: pretty(result) };
  } catch (error) {
    return fail(error);
  }
}

export async function listSessionPrompts(id: string): Promise<Outcome<InspectorPrompt[]>> {
  const held = sessions.get(id);
  if (!held) return missing();
  try {
    const { prompts } = await held.client.listPrompts();
    return {
      ok: true,
      value: prompts.map((prompt) => ({
        name: prompt.name,
        ...(prompt.description ? { description: prompt.description } : {}),
        ...(prompt.arguments
          ? {
              arguments: prompt.arguments.map((argument) => ({
                name: argument.name,
                ...(argument.description ? { description: argument.description } : {}),
                ...(argument.required ? { required: argument.required } : {}),
              })),
            }
          : {}),
      })),
    };
  } catch (error) {
    return fail(error);
  }
}

export async function getSessionPrompt(
  id: string,
  name: string,
  args: Record<string, string>,
): Promise<Outcome<InspectorResult>> {
  const held = sessions.get(id);
  if (!held) return missing();
  try {
    const result = await held.client.getPrompt({ name, arguments: args });
    return { ok: true, value: pretty(result) };
  } catch (error) {
    return fail(error);
  }
}
