"use client";

import { Globe, Pencil, Plug, Terminal, Trash2, Unplug } from "lucide-react";

import { CapabilityPanel } from "@/components/inspector/capability-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  InspectorPrompt,
  InspectorResource,
  InspectorResult,
  InspectorServer,
  InspectorTab,
  InspectorTool,
} from "@/lib/inspector/types";
import { serverTarget, transportName } from "@/lib/inspector/types";

export function ServerWorkspace({
  server,
  tools,
  resources,
  prompts,
  pending,
  error,
  onConnect,
  onDisconnect,
  onEdit,
  onDelete,
  onRefresh,
  onRunTool,
  onReadResource,
  onGetPrompt,
}: {
  server: InspectorServer;
  tools: InspectorTool[];
  resources: InspectorResource[];
  prompts: InspectorPrompt[];
  pending: boolean;
  error: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onRefresh: (tab: InspectorTab) => Promise<InspectorResult>;
  onRunTool: (name: string, args: Record<string, unknown>) => Promise<InspectorResult>;
  onReadResource: (uri: string) => Promise<InspectorResult>;
  onGetPrompt: (name: string, args: Record<string, string>) => Promise<InspectorResult>;
}) {
  const connected = server.status === "connected";
  const target = serverTarget(server);
  const TransportIcon = server.transport === "stdio" ? Terminal : Globe;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 p-3">
      <section className="rounded-xl border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-medium">{server.name}</h2>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <Badge variant="outline">
                <TransportIcon />
                {transportName(server.transport)}
              </Badge>
              <Badge variant={connected ? "default" : "secondary"}>
                {connected ? "연결됨" : "끊김"}
              </Badge>
              <span className="truncate font-mono text-xs text-muted-foreground" title={target}>
                {target}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {connected ? (
              <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onDisconnect}>
                <Unplug />
                연결 끊기
              </Button>
            ) : (
              <Button type="button" size="sm" disabled={pending} onClick={onConnect}>
                <Plug />
                {pending ? "연결 중" : error ? "다시 시도" : "연결"}
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={onEdit}>
              <Pencil />
              편집
            </Button>
            <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={onDelete}>
              <Trash2 />
              삭제
            </Button>
          </div>
        </div>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
      </section>
      {connected ? (
        <CapabilityPanel
          serverName={server.name}
          tools={tools}
          resources={resources}
          prompts={prompts}
          onRefresh={onRefresh}
          onRunTool={onRunTool}
          onReadResource={onReadResource}
          onGetPrompt={onGetPrompt}
        />
      ) : null}
    </div>
  );
}
