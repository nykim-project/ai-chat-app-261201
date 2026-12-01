export const DISABLED_TOOLS_KEY = "ai-chat-app:disabled-tools";

export type ToolSwitch = {
  server: string;
  name: string;
};

export function toolKey(server: string, name: string) {
  return `${server}\n${name}`;
}

export function readDisabledTools(): ToolSwitch[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(DISABLED_TOOLS_KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ToolSwitch =>
          !!item &&
          typeof item === "object" &&
          typeof (item as ToolSwitch).server === "string" &&
          typeof (item as ToolSwitch).name === "string",
      )
      .slice(0, 200);
  } catch {
    return [];
  }
}

export function writeDisabledTools(tools: ToolSwitch[]) {
  try {
    localStorage.setItem(DISABLED_TOOLS_KEY, JSON.stringify(tools.slice(0, 200)));
  } catch {
    // 저장 공간이 가득 차도 현재 화면의 선택은 유지한다.
  }
}

export function parseDisabledTools(value: unknown) {
  const disabled = new Set<string>();
  if (!Array.isArray(value)) return disabled;
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const server = (item as { server?: unknown }).server;
    const name = (item as { name?: unknown }).name;
    if (typeof server !== "string" || typeof name !== "string") continue;
    if (server.length > 80 || name.length > 120) continue;
    disabled.add(toolKey(server, name));
  }
  return disabled;
}
