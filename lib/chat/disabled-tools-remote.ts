import { readDisabledTools, type ToolSwitch } from "@/lib/chat/tool-switches";
import { ensureUser } from "@/lib/supabase/account";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { queueWrite, raise } from "@/lib/supabase/rows";

let writing = Promise.resolve();

async function writeDisabledTools(tools: ToolSwitch[]) {
  const userId = await ensureUser();
  const supabase = supabaseBrowser();
  const removed = await supabase.from("disabled_tools").delete().eq("user_id", userId);
  raise(removed.error);
  if (tools.length === 0) return;
  const { error } = await supabase.from("disabled_tools").insert(
    tools.slice(0, 200).map((tool) => ({
      user_id: userId,
      server_name: tool.server,
      tool_name: tool.name,
    })),
  );
  raise(error);
}

export function saveDisabledTools(tools: ToolSwitch[]) {
  const snapshot = tools.slice(0, 200);
  const queued = queueWrite(writing, () => writeDisabledTools(snapshot));
  writing = queued.next;
  return queued.run;
}

export async function fetchDisabledTools() {
  const supabase = supabaseBrowser();
  const { data, error } = await supabase.from("disabled_tools").select("server_name, tool_name");
  raise(error);
  return (data ?? [])
    .map((row) => ({ server: row.server_name, name: row.tool_name }))
    .filter((tool) => tool.server.length > 0 && tool.name.length > 0)
    .slice(0, 200);
}

export async function disabledToolCount() {
  const supabase = supabaseBrowser();
  const { count, error } = await supabase
    .from("disabled_tools")
    .select("tool_name", { count: "exact", head: true });
  raise(error);
  return count ?? 0;
}

export function localDisabledTools() {
  return readDisabledTools();
}
