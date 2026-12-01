import { jsonSchema, tool, type JSONSchema7, type ToolSet } from "ai";

import { toolCardPayload } from "@/lib/chat/tool-output";
import { toolKey } from "@/lib/chat/tool-switches";
import { callSessionToolRaw, listSessionTools } from "@/lib/inspector/session";

export type ChatMcpServer = {
  id: string;
  name: string;
};

const MAX_SERVERS = 8;
const MAX_TOOLS = 32;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseChatServers(value: unknown): ChatMcpServer[] {
  if (!Array.isArray(value)) return [];
  const servers: ChatMcpServer[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== "string" || !/^[0-9a-f-]{16,80}$/i.test(item.id)) continue;
    const name = typeof item.name === "string" && item.name.trim() ? item.name.trim().slice(0, 80) : "mcp";
    servers.push({ id: item.id, name });
    if (servers.length >= MAX_SERVERS) break;
  }
  return servers;
}

function alias(name: string, used: Set<string>) {
  const cleaned = name.replace(/[^A-Za-z0-9_-]/g, "_").replace(/^_+/, "").slice(0, 64) || "tool";
  let next = cleaned;
  let count = 2;
  while (used.has(next)) {
    const suffix = `_${count}`;
    next = `${cleaned.slice(0, 64 - suffix.length)}${suffix}`;
    count += 1;
  }
  used.add(next);
  return next;
}

function inputSchema(schema: unknown) {
  if (isRecord(schema)) return jsonSchema(schema as JSONSchema7);
  return jsonSchema({ type: "object", properties: {} });
}

export async function mcpToolSet(servers: ChatMcpServer[], disabled: Set<string>) {
  const tools: ToolSet = {};
  const used = new Set<string>();
  let reachable = false;

  for (const server of servers) {
    const listed = await listSessionTools(server.id);
    if (!listed.ok) continue;
    reachable = true;
    for (const item of listed.value) {
      if (disabled.has(toolKey(server.name, item.name))) continue;
      if (Object.keys(tools).length >= MAX_TOOLS) return { tools, reachable };
      const name = alias(item.name, used);
      const description = [server.name, item.description].filter(Boolean).join(" — ").slice(0, 1024);
      const sessionId = server.id;
      const mcpName = item.name;
      tools[name] = tool({
        description,
        inputSchema: inputSchema(item.inputSchema),
        execute: async (args) => {
          const input = isRecord(args) ? args : {};
          const called = await callSessionToolRaw(sessionId, mcpName, input);
          if (!called.ok) return { ok: false, text: called.error.message };
          return toolCardPayload(called.value);
        },
        toModelOutput: ({ output }) => ({ type: "text", value: output.text }),
      });
    }
  }

  return { tools, reachable };
}
