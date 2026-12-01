import { fetchDisabledTools, saveDisabledTools } from "@/lib/chat/disabled-tools-remote";
import { fetchChatArchive, saveChatArchive } from "@/lib/chat/remote-archive";
import {
  connectedChatServers,
  fetchInspectorArchive,
  saveInspectorArchive,
} from "@/lib/inspector/remote-archive";
import { prepareStorage } from "@/lib/supabase/migrate";

export { saveChatArchive, saveDisabledTools, saveInspectorArchive, connectedChatServers };

export async function loadChatArchive() {
  await prepareStorage();
  return fetchChatArchive();
}

export async function loadInspectorArchive() {
  await prepareStorage();
  return fetchInspectorArchive();
}

export async function loadDisabledTools() {
  await prepareStorage();
  return fetchDisabledTools();
}
