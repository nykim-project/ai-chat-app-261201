"use client";

import { useRef, useState, type ReactNode } from "react";
import { FolderOpen, MessageSquareText, RefreshCw, Wrench } from "lucide-react";

import { RequestPane } from "@/components/inspector/request-pane";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toolKey, type ToolSwitch } from "@/lib/chat/tool-switches";
import { loadDisabledTools, saveDisabledTools } from "@/lib/supabase/data";
import type {
  InspectorPrompt,
  InspectorResource,
  InspectorResult,
  InspectorTab,
  InspectorTool,
} from "@/lib/inspector/types";
import { cn } from "cn";

function isTab(value: unknown): value is InspectorTab {
  return value === "tools" || value === "resources" || value === "prompts";
}

function CatalogButton({
  active,
  title,
  detail,
  onClick,
}: {
  active: boolean;
  title: string;
  detail?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "flex w-full flex-col rounded-lg px-2.5 py-2 text-left",
        active ? "bg-accent text-accent-foreground" : "hover:bg-accent/70",
      )}
      onClick={onClick}
    >
      <span className="truncate text-sm">{title}</span>
      {detail ? <span className="truncate text-[11px] text-muted-foreground">{detail}</span> : null}
    </button>
  );
}

function ToolEnableSwitch({
  enabled,
  label,
  onToggle,
}: {
  enabled: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={label}
      className="shrink-0 rounded-md p-1.5 hover:bg-muted"
      onClick={onToggle}
    >
      <span
        className={
          enabled
            ? "relative block h-4 w-7 rounded-full bg-primary"
            : "relative block h-4 w-7 rounded-full bg-muted"
        }
      >
        <span
          className={
            enabled
              ? "absolute top-0.5 right-0.5 size-3 rounded-full bg-primary-foreground"
              : "absolute top-0.5 left-0.5 size-3 rounded-full bg-foreground/70"
          }
        />
      </span>
    </button>
  );
}

function EmptyItems({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <li className="flex flex-col items-center gap-2 px-3 py-10 text-center text-sm text-muted-foreground">
      {icon}
      {label}
    </li>
  );
}

export function CapabilityPanel({
  serverName,
  tools,
  resources,
  prompts,
  onRefresh,
  onRunTool,
  onReadResource,
  onGetPrompt,
}: {
  serverName: string;
  tools: InspectorTool[];
  resources: InspectorResource[];
  prompts: InspectorPrompt[];
  onRefresh: (tab: InspectorTab) => Promise<InspectorResult>;
  onRunTool: (name: string, args: Record<string, unknown>) => Promise<InspectorResult>;
  onReadResource: (uri: string) => Promise<InspectorResult>;
  onGetPrompt: (name: string, args: Record<string, string>) => Promise<InspectorResult>;
}) {
  const [tab, setTab] = useState<InspectorTab>("tools");
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<InspectorResult | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [disabled, setDisabled] = useState<ToolSwitch[]>([]);
  const started = useRef<Promise<void> | null>(null);
  if (started.current == null) {
    started.current = loadDisabledTools()
      .then(setDisabled)
      .catch(() => undefined);
  }
  const off = new Set(disabled.map((item) => toolKey(item.server, item.name)));
  const tool = tab === "tools" ? (tools.find((item) => item.name === selected) ?? null) : null;
  const resource = tab === "resources" ? (resources.find((item) => item.uri === selected) ?? null) : null;
  const prompt = tab === "prompts" ? (prompts.find((item) => item.name === selected) ?? null) : null;

  function toggleTool(name: string) {
    setDisabled((current) => {
      const key = toolKey(serverName, name);
      const next = current.some((item) => toolKey(item.server, item.name) === key)
        ? current.filter((item) => toolKey(item.server, item.name) !== key)
        : [...current, { server: serverName, name }];
      void saveDisabledTools(next);
      return next;
    });
  }

  function choose(id: string) {
    setSelected(id);
    setResult(null);
  }

  function changeTab(value: InspectorTab) {
    setTab(value);
    setSelected(null);
    setResult(null);
  }

  async function refresh() {
    setRefreshing(true);
    try {
      setResult(await onRefresh(tab));
    } catch (error) {
      setResult({
        tone: "error",
        body: error instanceof Error ? error.message : "목록을 가져오지 못했습니다.",
      });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <Tabs
      value={tab}
      className="min-h-0 flex-1 flex-col gap-0"
      onValueChange={(value) => {
        if (isTab(value)) changeTab(value);
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
        <section className="flex max-h-72 min-h-0 flex-col overflow-hidden rounded-xl border bg-card md:max-h-none md:w-80 md:shrink-0">
          <div className="flex items-center gap-1 border-b px-2 py-2">
            <TabsList>
              <TabsTrigger value="tools">
                <Wrench />
                도구
              </TabsTrigger>
              <TabsTrigger value="resources">
                <FolderOpen />
                리소스
              </TabsTrigger>
              <TabsTrigger value="prompts">
                <MessageSquareText />
                프롬프트
              </TabsTrigger>
            </TabsList>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="ml-auto"
              aria-label="새로고침"
              disabled={refreshing}
              onClick={() => void refresh()}
            >
              <RefreshCw className={refreshing ? "animate-spin" : undefined} />
            </Button>
          </div>
          <TabsContent value="tools" className="min-h-0 flex-1 overflow-y-auto">
            <ul className="flex flex-col gap-0.5 p-2">
              {tools.length === 0 ? (
                <EmptyItems icon={<Wrench className="size-4" />} label="표시할 도구가 없습니다." />
              ) : (
                tools.map((item) => (
                  <li key={item.name} className="flex items-center gap-1">
                    <ToolEnableSwitch
                      enabled={!off.has(toolKey(serverName, item.name))}
                      label={`${item.name} 사용`}
                      onToggle={() => toggleTool(item.name)}
                    />
                    <div className="min-w-0 flex-1">
                      <CatalogButton
                        active={selected === item.name}
                        title={item.name}
                        detail={item.description}
                        onClick={() => choose(item.name)}
                      />
                    </div>
                  </li>
                ))
              )}
            </ul>
          </TabsContent>
          <TabsContent value="resources" className="min-h-0 flex-1 overflow-y-auto">
            <ul className="flex flex-col gap-0.5 p-2">
              {resources.length === 0 ? (
                <EmptyItems icon={<FolderOpen className="size-4" />} label="표시할 리소스가 없습니다." />
              ) : (
                resources.map((item) => (
                  <li key={item.uri}>
                    <CatalogButton
                      active={selected === item.uri}
                      title={item.name}
                      detail={item.uri}
                      onClick={() => choose(item.uri)}
                    />
                  </li>
                ))
              )}
            </ul>
          </TabsContent>
          <TabsContent value="prompts" className="min-h-0 flex-1 overflow-y-auto">
            <ul className="flex flex-col gap-0.5 p-2">
              {prompts.length === 0 ? (
                <EmptyItems icon={<MessageSquareText className="size-4" />} label="표시할 프롬프트가 없습니다." />
              ) : (
                prompts.map((item) => (
                  <li key={item.name}>
                    <CatalogButton
                      active={selected === item.name}
                      title={item.name}
                      detail={item.description}
                      onClick={() => choose(item.name)}
                    />
                  </li>
                ))
              )}
            </ul>
          </TabsContent>
        </section>
        <section className="min-h-0 flex-1 overflow-y-auto rounded-xl border bg-card p-4">
          <RequestPane
            key={`${tab}:${selected ?? ""}`}
            tab={tab}
            tool={tool}
            resource={resource}
            prompt={prompt}
            result={result}
            onResult={setResult}
            onRunTool={onRunTool}
            onReadResource={onReadResource}
            onGetPrompt={onGetPrompt}
          />
        </section>
      </div>
    </Tabs>
  );
}
