import { chatCount, saveChatArchive } from "@/lib/chat/remote-archive";
import { localDisabledTools, disabledToolCount, saveDisabledTools } from "@/lib/chat/disabled-tools-remote";
import { CHAT_STORAGE_KEY, parseArchive } from "@/lib/chat/storage";
import { DISABLED_TOOLS_KEY } from "@/lib/chat/tool-switches";
import { INSPECTOR_STORAGE_KEY, parseInspectorArchive } from "@/lib/inspector/storage";
import { saveInspectorArchive, serverCount } from "@/lib/inspector/remote-archive";
import { ensureUser } from "@/lib/supabase/account";

let pending: Promise<void> | null = null;

function raw(key: string) {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem(key);
}

function clear(key: string) {
  localStorage.removeItem(key);
}

async function uploadChats() {
  const stored = raw(CHAT_STORAGE_KEY);
  if (!stored) return;
  if ((await chatCount()) > 0) {
    clear(CHAT_STORAGE_KEY);
    return;
  }
  const archive = parseArchive(stored);
  if (archive) await saveChatArchive(archive);
  clear(CHAT_STORAGE_KEY);
}

async function uploadServers() {
  const stored = raw(INSPECTOR_STORAGE_KEY);
  if (!stored) return;
  if ((await serverCount()) > 0) {
    clear(INSPECTOR_STORAGE_KEY);
    return;
  }
  await saveInspectorArchive(parseInspectorArchive(stored));
  clear(INSPECTOR_STORAGE_KEY);
}

async function uploadTools() {
  const stored = raw(DISABLED_TOOLS_KEY);
  if (stored === null) return;
  if ((await disabledToolCount()) > 0) {
    clear(DISABLED_TOOLS_KEY);
    return;
  }
  const tools = localDisabledTools();
  if (tools.length > 0) await saveDisabledTools(tools);
  clear(DISABLED_TOOLS_KEY);
}

async function uploadLocal() {
  await ensureUser();
  await uploadChats();
  await uploadServers();
  await uploadTools();
}

export function prepareStorage() {
  pending ??= uploadLocal().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}
