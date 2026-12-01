import { clipArchive, parseArchive, type ChatArchive } from "@/lib/chat/storage";
import { ensureUser } from "@/lib/supabase/account";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { deleteMissing, queueWrite, raise } from "@/lib/supabase/rows";

type ChatRow = {
  id: string;
  title: string;
  title_edited: boolean;
  updated_at: string;
  last_asked_at: string | null;
  provider: string;
  model: string;
  effort: string;
  messages: unknown;
};

let writing = Promise.resolve();

function snapshot(archive: ChatArchive) {
  return JSON.parse(JSON.stringify(clipArchive(archive))) as ChatArchive;
}

async function writeChatArchive(archive: ChatArchive) {
  const userId = await ensureUser();
  const supabase = supabaseBrowser();
  if (archive.chats.length > 0) {
    const { error } = await supabase.from("chats").upsert(
      archive.chats.map((chat) => ({
        id: chat.id,
        user_id: userId,
        title: chat.title,
        title_edited: chat.titleEdited,
        updated_at: new Date(chat.updatedAt).toISOString(),
        last_asked_at: chat.lastAskedAt ? new Date(chat.lastAskedAt).toISOString() : null,
        provider: chat.provider,
        model: chat.model,
        effort: chat.effort,
        messages: chat.messages,
      })),
      { onConflict: "id" },
    );
    raise(error);
  }
  await deleteMissing(
    supabase,
    "chats",
    userId,
    archive.chats.map((chat) => chat.id),
  );
  const active = archive.chats.some((chat) => chat.id === archive.activeId) ? archive.activeId : null;
  const { error } = await supabase.from("chat_state").upsert(
    { user_id: userId, active_chat_id: active },
    { onConflict: "user_id" },
  );
  raise(error);
}

export function saveChatArchive(archive: ChatArchive) {
  const queued = queueWrite(writing, () => writeChatArchive(snapshot(archive)));
  writing = queued.next;
  return queued.run;
}

export async function fetchChatArchive() {
  const supabase = supabaseBrowser();
  const chats = await supabase
    .from("chats")
    .select("id, title, title_edited, updated_at, last_asked_at, provider, model, effort, messages")
    .order("updated_at", { ascending: false });
  raise(chats.error);
  const state = await supabase.from("chat_state").select("active_chat_id").maybeSingle();
  raise(state.error);
  const rows = (chats.data ?? []) as ChatRow[];
  if (rows.length === 0) return null;
  return parseArchive(
    JSON.stringify({
      activeId: state.data?.active_chat_id ?? rows[0]?.id,
      chats: rows.map((row) => ({
        id: row.id,
        title: row.title,
        titleEdited: row.title_edited,
        updatedAt: Date.parse(row.updated_at),
        lastAskedAt: row.last_asked_at ? Date.parse(row.last_asked_at) : undefined,
        provider: row.provider,
        model: row.model,
        effort: row.effort,
        messages: Array.isArray(row.messages) ? row.messages : [],
      })),
    }),
  );
}

export async function chatCount() {
  const supabase = supabaseBrowser();
  const { count, error } = await supabase.from("chats").select("id", { count: "exact", head: true });
  raise(error);
  return count ?? 0;
}
