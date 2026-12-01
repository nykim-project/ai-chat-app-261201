"use client";

import { PanelLeft } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { ImportDialog } from "@/components/inspector/import-dialog";
import { ServerFormDialog } from "@/components/inspector/server-form-dialog";
import { ServerList } from "@/components/inspector/server-list";
import { ServerWorkspace } from "@/components/inspector/server-workspace";
import { Button } from "@/components/ui/button";
import {
  closeSession,
  fetchCatalog,
  fetchPrompts,
  fetchResources,
  fetchTools,
  getPrompt,
  openSession,
  readResource,
  runTool,
  type InspectorCatalog,
} from "@/lib/inspector/browser";
import { createDraft, parseMcpConfig, serializeMcpConfig } from "@/lib/inspector/config";
import type { InspectorArchive } from "@/lib/inspector/storage";
import { loadInspectorArchive, saveInspectorArchive } from "@/lib/supabase/data";
import type {
  InspectorResult,
  InspectorServer,
  InspectorTab,
  ServerDraft,
} from "@/lib/inspector/types";

type FormMode = { mode: "create" } | { mode: "edit"; id: string } | null;

const emptyCatalog: InspectorCatalog = { tools: [], resources: [], prompts: [] };

function withId(draft: ServerDraft): InspectorServer {
  return { ...draft, id: crypto.randomUUID(), status: "disconnected" };
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "MCP 서버에 연결하지 못했습니다.";
}

function downloadConfig(servers: InspectorServer[]) {
  const blob = new Blob([serializeMcpConfig(servers)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "mcp.json";
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function subscribeToNothing() {
  return () => {};
}

function InspectorApp({ initial }: { initial: InspectorArchive }) {
  const [servers, setServers] = useState(initial.servers);
  const [activeId, setActiveId] = useState(initial.activeId);
  const [formMode, setFormMode] = useState<FormMode>(null);
  const [formKey, setFormKey] = useState(0);
  const [importOpen, setImportOpen] = useState(false);
  const [importKey, setImportKey] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [catalogs, setCatalogs] = useState<Record<string, InspectorCatalog>>({});
  const active = servers.find((server) => server.id === activeId) ?? null;
  const editing = formMode?.mode === "edit" ? servers.find((server) => server.id === formMode.id) : undefined;

  useEffect(() => {
    void saveInspectorArchive({ activeId, servers }).catch(() => undefined);
  }, [activeId, servers]);

  useEffect(() => {
    let cancelled = false;
    const connected = initial.servers.filter((server) => server.status === "connected" && server.sessionId);
    void Promise.all(
      connected.map(async (server) => {
        try {
          const catalog = await fetchCatalog(server.sessionId!);
          if (cancelled) return;
          setCatalogs((current) => ({ ...current, [server.id]: catalog }));
        } catch {
          if (cancelled) return;
          setServers((current) =>
            current.map((item) =>
              item.id === server.id ? { ...item, status: "disconnected", sessionId: undefined } : item,
            ),
          );
        }
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [initial.servers]);

  function openCreate() {
    setImportOpen(false);
    setFormKey((value) => value + 1);
    setFormMode({ mode: "create" });
  }

  function openEdit(id: string) {
    setImportOpen(false);
    setFormKey((value) => value + 1);
    setFormMode({ mode: "edit", id });
  }

  function openImport() {
    setFormMode(null);
    setImportKey((value) => value + 1);
    setImportOpen(true);
  }

  function selectServer(id: string) {
    setActiveId(id);
    setMobileOpen(false);
  }

  function clearServerData(id: string) {
    setCatalogs((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
    setErrors((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function dropConnection(id: string) {
    setServers((current) =>
      current.map((server) =>
        server.id === id ? { ...server, status: "disconnected", sessionId: undefined } : server,
      ),
    );
    setCatalogs((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  async function connect(server: InspectorServer) {
    setPendingId(server.id);
    setErrors((current) => {
      if (!(server.id in current)) return current;
      const next = { ...current };
      delete next[server.id];
      return next;
    });
    let sessionId: string | undefined;
    try {
      sessionId = await openSession(server);
      const catalog = await fetchCatalog(sessionId);
      setServers((current) =>
        current.map((item) =>
          item.id === server.id ? { ...item, status: "connected", sessionId } : item,
        ),
      );
      setCatalogs((current) => ({ ...current, [server.id]: catalog }));
    } catch (error) {
      if (sessionId) await closeSession(sessionId).catch(() => undefined);
      setErrors((current) => ({ ...current, [server.id]: messageOf(error) }));
    } finally {
      setPendingId(null);
    }
  }

  async function disconnect(server: InspectorServer) {
    setPendingId(server.id);
    try {
      if (server.sessionId) await closeSession(server.sessionId);
    } catch (error) {
      setErrors((current) => ({ ...current, [server.id]: messageOf(error) }));
    } finally {
      dropConnection(server.id);
      setPendingId(null);
    }
  }

  async function saveServer(draft: ServerDraft) {
    if (editing) {
      if (editing.sessionId) await closeSession(editing.sessionId).catch(() => undefined);
      setServers((current) =>
        current.map((server) =>
          server.id === editing.id
            ? { ...server, ...draft, status: "disconnected", sessionId: undefined }
            : server,
        ),
      );
      clearServerData(editing.id);
    } else {
      const server = withId(draft);
      setServers((current) => [...current, server]);
      setActiveId(server.id);
    }
    setFormMode(null);
    setMobileOpen(false);
  }

  async function removeServer(id: string) {
    const target = servers.find((server) => server.id === id);
    if (target?.sessionId) await closeSession(target.sessionId).catch(() => undefined);
    const next = servers.filter((server) => server.id !== id);
    setServers(next);
    clearServerData(id);
    if (activeId === id) setActiveId(next[0]?.id ?? null);
  }

  async function importConfig(raw: string) {
    const parsed = parseMcpConfig(raw);
    if (!parsed.ok) return parsed.error;
    await Promise.all(
      servers.map((server) => (server.sessionId ? closeSession(server.sessionId).catch(() => undefined) : undefined)),
    );
    const next = parsed.servers.map(withId);
    setServers(next);
    setActiveId(next[0]?.id ?? null);
    setCatalogs({});
    setErrors({});
    setImportOpen(false);
    setMobileOpen(false);
    return null;
  }

  function loseSession(id: string, error: unknown): never {
    if (error instanceof Error && error.message === "연결이 없습니다. 다시 연결하세요.") dropConnection(id);
    throw error;
  }

  async function refresh(server: InspectorServer, tab: InspectorTab): Promise<InspectorResult> {
    if (!server.sessionId) throw new Error("연결이 없습니다. 다시 연결하세요.");
    const sessionId = server.sessionId;
    try {
      if (tab === "tools") {
        const tools = await fetchTools(sessionId);
        setCatalogs((current) => ({ ...current, [server.id]: { ...(current[server.id] ?? emptyCatalog), tools } }));
        return {
          tone: "idle",
          body: JSON.stringify({ count: tools.length, tools: tools.map((tool) => tool.name) }, null, 2),
        };
      }
      if (tab === "resources") {
        const resources = await fetchResources(sessionId);
        setCatalogs((current) => ({
          ...current,
          [server.id]: { ...(current[server.id] ?? emptyCatalog), resources },
        }));
        return {
          tone: "idle",
          body: JSON.stringify({ count: resources.length, resources: resources.map((item) => item.uri) }, null, 2),
        };
      }
      const prompts = await fetchPrompts(sessionId);
      setCatalogs((current) => ({ ...current, [server.id]: { ...(current[server.id] ?? emptyCatalog), prompts } }));
      return {
        tone: "idle",
        body: JSON.stringify({ count: prompts.length, prompts: prompts.map((item) => item.name) }, null, 2),
      };
    } catch (error) {
      loseSession(server.id, error);
    }
  }

  function callSession<T>(server: InspectorServer, run: (sessionId: string) => Promise<T>) {
    if (!server.sessionId) return Promise.reject(new Error("연결이 없습니다. 다시 연결하세요."));
    return run(server.sessionId).catch((error: unknown) => loseSession(server.id, error));
  }

  const catalog = active ? (catalogs[active.id] ?? emptyCatalog) : emptyCatalog;

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <ServerList
        servers={servers}
        activeId={active?.id ?? null}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onSelect={selectServer}
        onAdd={openCreate}
        onImport={openImport}
        onExport={() => downloadConfig(servers)}
      />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex items-center border-b px-2 py-2 md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="서버 목록"
            onClick={() => setMobileOpen(true)}
          >
            <PanelLeft />
          </Button>
        </div>
        {active ? (
          <ServerWorkspace
            key={active.id}
            server={active}
            tools={catalog.tools}
            resources={catalog.resources}
            prompts={catalog.prompts}
            pending={pendingId === active.id}
            error={errors[active.id] ?? null}
            onConnect={() => void connect(active)}
            onDisconnect={() => void disconnect(active)}
            onEdit={() => openEdit(active.id)}
            onDelete={() => void removeServer(active.id)}
            onRefresh={(tab) => refresh(active, tab)}
            onRunTool={(name, args) => callSession(active, (sessionId) => runTool(sessionId, name, args))}
            onReadResource={(uri) => callSession(active, (sessionId) => readResource(sessionId, uri))}
            onGetPrompt={(name, args) => callSession(active, (sessionId) => getPrompt(sessionId, name, args))}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6">
            <p className="text-sm text-muted-foreground">서버가 없습니다.</p>
            <Button type="button" onClick={openCreate}>
              서버 추가
            </Button>
          </div>
        )}
      </main>
      <ServerFormDialog
        key={`form-${formKey}`}
        open={formMode !== null}
        title={editing ? "서버 편집" : "서버 추가"}
        initial={editing ?? createDraft()}
        takenNames={servers.filter((server) => server.id !== editing?.id).map((server) => server.name)}
        onOpenChange={(open) => {
          if (!open) setFormMode(null);
        }}
        onSave={(draft) => void saveServer(draft)}
      />
      <ImportDialog
        key={`import-${importKey}`}
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={importConfig}
      />
    </div>
  );
}

export function InspectorScreen() {
  const hydrated = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const [initial, setInitial] = useState<InspectorArchive | undefined>(undefined);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadInspectorArchive()
      .then((value) => {
        if (!cancelled) setInitial(value);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : "저장소를 불러오지 못했습니다.");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (!hydrated || (initial === undefined && !storageError)) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
        불러오는 중
      </div>
    );
  }

  if (storageError || initial === undefined) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-sm text-muted-foreground">
        <p>{storageError ?? "저장소를 불러오지 못했습니다."}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setStorageError(null);
            setInitial(undefined);
            setAttempt((current) => current + 1);
          }}
        >
          다시 시도
        </Button>
      </div>
    );
  }

  return <InspectorApp initial={initial} />;
}
