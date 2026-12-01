export type McpTransport = "stdio" | "streamable-http";

export type ConnectionStatus = "disconnected" | "connected";

export type KeyValue = {
  id: string;
  key: string;
  value: string;
};

export type ServerDraft = {
  name: string;
  transport: McpTransport;
  command: string;
  args: string[];
  env: KeyValue[];
  cwd: string;
  url: string;
  headers: KeyValue[];
};

export type InspectorServer = ServerDraft & {
  id: string;
  status: ConnectionStatus;
  sessionId?: string;
};

export type InspectorTab = "tools" | "resources" | "prompts";

export type InspectorTool = {
  name: string;
  description?: string;
  inputSchema?: unknown;
};

export type InspectorResource = {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
};

export type InspectorPromptArgument = {
  name: string;
  description?: string;
  required?: boolean;
};

export type InspectorPrompt = {
  name: string;
  description?: string;
  arguments?: InspectorPromptArgument[];
};

export type InspectorResult = {
  tone: "idle" | "error";
  body: string;
};

export function transportName(transport: McpTransport) {
  return transport === "stdio" ? "stdio" : "Streamable HTTP";
}

export function serverTarget(server: Pick<ServerDraft, "transport" | "command" | "args" | "url">) {
  if (server.transport === "streamable-http") return server.url;
  return [server.command, ...server.args].filter((part) => part.length > 0).join(" ");
}
