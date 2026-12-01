"use client";

import { Download, Globe, MessageSquare, Plus, Terminal, Upload, X } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { serverTarget } from "@/lib/inspector/types";
import type { InspectorServer } from "@/lib/inspector/types";
import { cn } from "cn";

export function ServerList({
  servers,
  activeId,
  mobileOpen,
  onClose,
  onSelect,
  onAdd,
  onImport,
  onExport,
}: {
  servers: InspectorServer[];
  activeId: string | null;
  mobileOpen: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onImport: () => void;
  onExport: () => void;
}) {
  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="서버 목록 닫기"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-80 flex-col border-r bg-sidebar text-sidebar-foreground md:static",
          mobileOpen ? "flex" : "hidden md:flex",
        )}
      >
        <div className="flex items-center gap-2 px-3 py-3">
          <h1 className="min-w-0 flex-1 truncate px-2 text-sm font-medium">인스펙터</h1>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="닫기"
            onClick={onClose}
          >
            <X />
          </Button>
        </div>
        <div className="flex flex-col gap-2 px-3 pb-3">
          <Button type="button" onClick={onAdd}>
            <Plus />
            서버 추가
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={onImport}>
              <Upload />
              가져오기
            </Button>
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={servers.length === 0}
              onClick={onExport}
            >
              <Download />
              내보내기
            </Button>
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" aria-label="MCP 서버">
          {servers.length === 0 ? (
            <p className="px-2.5 py-6 text-center text-sm text-muted-foreground">서버가 없습니다.</p>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {servers.map((server) => {
                const active = server.id === activeId;
                return (
                  <li key={server.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      className={cn(
                        "flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "hover:bg-sidebar-accent/70",
                      )}
                      onClick={() => onSelect(server.id)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {server.transport === "stdio" ? (
                          <Terminal className="size-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <Globe className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <span className="truncate text-sm">{server.name}</span>
                      </span>
                      <span className="flex min-w-0 items-center gap-1.5 pl-6 text-[11px] text-muted-foreground">
                        <span
                          className={cn(
                            "size-1.5 shrink-0 rounded-full",
                            server.status === "connected" ? "bg-primary" : "bg-muted-foreground/40",
                          )}
                        />
                        <span className="truncate font-mono">{serverTarget(server)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>
        <div className="border-t p-2">
          <Link
            href="/"
            className={cn(buttonVariants({ variant: "ghost" }), "h-9 w-full justify-start gap-2 px-2")}
          >
            <MessageSquare />
            대화
          </Link>
        </div>
      </aside>
    </>
  );
}
