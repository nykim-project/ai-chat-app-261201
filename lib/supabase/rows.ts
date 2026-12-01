import type { SupabaseClient } from "@supabase/supabase-js";

export function raise(error: { code?: string } | null) {
  if (!error) return;
  console.error("[supabase]", error.code ?? "request");
  throw new Error("저장소 요청에 실패했습니다.");
}

function quotedIn(ids: string[]) {
  return `(${ids.map((id) => `"${id.replaceAll('"', "")}"`).join(",")})`;
}

export async function deleteMissing(
  supabase: SupabaseClient,
  table: "chats" | "mcp_servers",
  userId: string,
  ids: string[],
) {
  let query = supabase.from(table).delete().eq("user_id", userId);
  if (ids.length > 0) query = query.not("id", "in", quotedIn(ids));
  const { error } = await query;
  raise(error);
}

export function queueWrite(current: Promise<void>, write: () => Promise<void>) {
  const run = current.then(write);
  return { run, next: run.catch(() => undefined) };
}
