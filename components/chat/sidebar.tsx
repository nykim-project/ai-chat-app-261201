"use client";

import { Cable, MessageSquare, Pencil, SquarePen, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import type { StoredChat } from "@/lib/chat/storage";

function formatAsked(timestamp: number) {
  const date = new Date(timestamp);
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${date.getMonth() + 1}. ${date.getDate()}. ${hour}:${minute}`;
}

export function Sidebar({
  chats,
  activeId,
  mobileOpen,
  onClose,
  onSelect,
  onNew,
  onDelete,
  onRename,
}: {
  chats: StoredChat[];
  activeId: string;
  mobileOpen: boolean;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
}) {
  const ordered = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const skipCommit = useRef(false);
  const committed = useRef(false);

  function beginEdit(chat: StoredChat) {
    skipCommit.current = false;
    committed.current = false;
    setEditingId(chat.id);
    setDraft(chat.title);
  }

  function commitEdit(chat: StoredChat) {
    if (skipCommit.current || committed.current) {
      skipCommit.current = false;
      return;
    }
    committed.current = true;
    const next = draft.trim().replace(/\s+/g, " ").slice(0, 80);
    if (next && next !== chat.title) onRename(chat.id, next);
    setEditingId(null);
  }

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="대화 목록 닫기"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onClose}
        />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r bg-sidebar text-sidebar-foreground md:static",
          mobileOpen ? "flex" : "hidden md:flex",
        )}
      >
        <div className="flex items-center gap-2 px-3 py-3">
          <Button
            type="button"
            variant="ghost"
            className="h-9 flex-1 justify-start gap-2 px-2"
            onClick={onNew}
          >
            <SquarePen />
            새 대화
          </Button>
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
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3" aria-label="대화 목록">
          <ul className="flex flex-col gap-0.5">
            {ordered.map((chat) => {
              const active = chat.id === activeId;
              const editing = editingId === chat.id;
              return (
                <li key={chat.id} className="group relative">
                  {editing ? (
                    <form
                      className="flex items-center gap-2 rounded-lg bg-sidebar-accent px-2.5 py-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        commitEdit(chat);
                      }}
                    >
                      <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                      <input
                        autoFocus
                        value={draft}
                        maxLength={80}
                        aria-label="대화 제목"
                        className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                        onChange={(event) => setDraft(event.target.value)}
                        onBlur={() => commitEdit(chat)}
                        onKeyDown={(event) => {
                          if (event.key !== "Escape") return;
                          event.preventDefault();
                          skipCommit.current = true;
                          setEditingId(null);
                        }}
                      />
                    </form>
                  ) : (
                    <button
                      type="button"
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 pr-16 text-left",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground"
                          : "hover:bg-sidebar-accent/70",
                      )}
                      onClick={() => onSelect(chat.id)}
                      onDoubleClick={() => beginEdit(chat)}
                    >
                      <MessageSquare className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm">{chat.title}</span>
                        {chat.lastAskedAt ? (
                          <span className="block text-[11px] text-muted-foreground tabular-nums">
                            {formatAsked(chat.lastAskedAt)}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  )}
                  {editing ? null : (
                    <div className="absolute top-1/2 right-1 flex -translate-y-1/2 opacity-0 group-hover:opacity-100">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="제목 수정"
                        onClick={() => beginEdit(chat)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label="대화 삭제"
                        onClick={() => onDelete(chat.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="border-t p-2">
          <Link
            href="/inspector"
            className={cn(buttonVariants({ variant: "ghost" }), "h-9 w-full justify-start gap-2 px-2")}
          >
            <Cable />
            인스펙터
          </Link>
        </div>
      </aside>
    </>
  );
}
