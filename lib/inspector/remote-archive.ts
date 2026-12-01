import { parseInspectorArchive, type InspectorArchive } from "@/lib/inspector/storage";
import type { InspectorServer } from "@/lib/inspector/types";
import { ensureUser } from "@/lib/supabase/account";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { deleteMissing, queueWrite, raise } from "@/lib/supabase/rows";

type ServerRow = {
  id: string;
  name: string;
  transport: string;
  command: string;
  args: unknown;
  cwd: string;
  url: string;
  status: string;
  session_id: string | null;
  position: number;
};

let writing = Promise.resolve();

function storedServer(server: InspectorServer, userId: string, position: number) {
  const connected = server.status === "connected" && Boolean(server.sessionId);
  return {
    id: server.id,
    user_id: userId,
    name: server.name,
    transport: server.transport,
    command: server.command,
    args: server.args,
    cwd: server.cwd,
    url: server.url,
    status: connected ? "connected" : "disconnected",
    session_id: connected ? (server.sessionId ?? null) : null,
    position,
  };
}

async function writeInspectorArchive(archive: InspectorArchive) {
  const userId = await ensureUser();
  const supabase = supabaseBrowser();
  const servers = archive.servers.slice(0, 40);
  if (servers.length > 0) {
    const { error } = await supabase.from("mcp_servers").upsert(
      servers.map((server, position) => storedServer(server, userId, position)),
      { onConflict: "id" },
    );
    raise(error);
  }
  await deleteMissing(
    supabase,
    "mcp_servers",
    userId,
    servers.map((server) => server.id),
  );
  const active = servers.some((server) => server.id === archive.activeId) ? archive.activeId : null;
  const { error } = await supabase.from("inspector_state").upsert(
    { user_id: userId, active_server_id: active },
    { onConflict: "user_id" },
  );
  raise(error);
}

export function saveInspectorArchive(archive: InspectorArchive) {
  const queued = queueWrite(writing, () =>
    writeInspectorArchive(JSON.parse(JSON.stringify(archive)) as InspectorArchive),
  );
  writing = queued.next;
  return queued.run;
}

export async function fetchInspectorArchive() {
  const supabase = supabaseBrowser();
  const servers = await supabase
    .from("mcp_servers")
    .select("id, name, transport, command, args, cwd, url, status, session_id, position")
    .order("position", { ascending: true });
  raise(servers.error);
  const state = await supabase.from("inspector_state").select("active_server_id").maybeSingle();
  raise(state.error);
  const rows = (servers.data ?? []) as ServerRow[];
  return parseInspectorArchive(
    JSON.stringify({
      activeId: state.data?.active_server_id ?? null,
      servers: rows.map((row) => ({
        id: row.id,
        name: row.name,
        transport: row.transport,
        command: row.command,
        args: Array.isArray(row.args) ? row.args : [],
        cwd: row.cwd,
        url: row.url,
        status: row.status,
        ...(row.session_id ? { sessionId: row.session_id } : {}),
      })),
    }),
  );
}

export async function serverCount() {
  const supabase = supabaseBrowser();
  const { count, error } = await supabase.from("mcp_servers").select("id", { count: "exact", head: true });
  raise(error);
  return count ?? 0;
}

export async function connectedChatServers() {
  const archive = await fetchInspectorArchive();
  return archive.servers
    .filter((server) => server.status === "connected" && server.sessionId)
    .map((server) => ({ id: server.sessionId!, name: server.name }));
}
