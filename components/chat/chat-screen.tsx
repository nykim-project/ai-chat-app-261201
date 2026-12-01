"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, isToolUIPart } from "ai";
import { PanelLeft } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

import { Composer } from "@/components/chat/composer";
import { MessageList } from "@/components/chat/message-list";
import { Sidebar } from "@/components/chat/sidebar";
import { Button } from "@/components/ui/button";
import { publicChatMessage } from "@/lib/chat/errors";
import { defaultEffort, fallbackModels, type ChatModel, type EffortId } from "@/lib/chat/models";
import { lastUserMessage } from "@/lib/chat/text";
import {
  alignChat,
  chatTitle,
  createChat,
  type ChatArchive,
  type StoredChat,
} from "@/lib/chat/storage";
import { connectedChatServers, loadChatArchive, loadDisabledTools, saveChatArchive } from "@/lib/supabase/data";

async function chatFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await globalThis.fetch(input, init);
  if (response.ok) return response;

  let message: unknown;
  try {
    message = ((await response.json()) as { message?: unknown }).message;
  } catch {
    message = undefined;
  }

  throw new Error(publicChatMessage(message));
}

function signature(chat: StoredChat) {
  return JSON.stringify({
    provider: chat.provider,
    model: chat.model,
    effort: chat.effort,
    title: chat.title,
    titleEdited: chat.titleEdited,
    lastAskedAt: chat.lastAskedAt,
    messages: chat.messages.map((message) => ({
      id: message.id,
      role: message.role,
      parts: message.parts.map((part) => {
        if (part.type === "text") return { type: "text", text: part.text };
        if (part.type === "file") return { type: "file", mediaType: part.mediaType, url: part.url };
        if (isToolUIPart(part)) {
          return { type: part.type, state: part.state, id: part.toolCallId };
        }
        return { type: part.type };
      }),
    })),
  });
}

function ChatThread({
  chat,
  models,
  onUpdate,
}: {
  chat: StoredChat;
  models: ChatModel[];
  onUpdate: (chat: StoredChat) => void;
}) {
  const [model, setModel] = useState(chat.model);
  const [effort, setEffort] = useState<EffortId>(chat.effort);
  const [input, setInput] = useState("");
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat/stream",
        fetch: chatFetch,
      }),
    [],
  );
  const { messages, sendMessage, status, error, stop, regenerate, clearError } = useChat({
    id: chat.id,
    messages: chat.messages,
    transport,
  });
  const selected = models.find((item) => item.id === model);
  const activeEffort =
    selected && selected.efforts.includes(effort) ? effort : defaultEffort(selected?.efforts ?? []);
  const pending = status === "submitted" || status === "streaming";
  const saved = useRef("");
  const userIdRef = useRef(lastUserMessage(chat.messages)?.id);

  useEffect(() => {
    const lastUser = lastUserMessage(messages);
    let lastAskedAt = chat.lastAskedAt;
    if (lastUser && lastUser.id !== userIdRef.current) {
      userIdRef.current = lastUser.id;
      lastAskedAt = Date.now();
    }
    const next: StoredChat = {
      id: chat.id,
      provider: selected?.provider ?? chat.provider,
      model,
      effort: activeEffort,
      title: chatTitle(messages),
      titleEdited: false,
      updatedAt: Date.now(),
      lastAskedAt,
      messages,
    };
    const nextSignature = signature(next);
    if (saved.current === nextSignature) return;
    saved.current = nextSignature;
    onUpdate(next);
  }, [activeEffort, chat.id, chat.lastAskedAt, chat.provider, messages, model, onUpdate, selected]);

  async function requestBody() {
    const [servers, disabledTools] = await Promise.all([
      connectedChatServers().catch(() => []),
      loadDisabledTools().catch(() => []),
    ]);
    return {
      model,
      effort: activeEffort,
      servers,
      disabledTools,
    };
  }

  function submit() {
    const text = input.trim();
    if (!text || !selected?.configured || pending) return;
    clearError();
    setInput("");
    void requestBody().then((body) => {
      void sendMessage({ text }, { body });
    });
  }

  function retry() {
    clearError();
    void requestBody().then((body) => {
      const request = { body };
      if (messages.at(-1)?.role === "assistant") {
        void regenerate(request);
        return;
      }
      void sendMessage(undefined, request);
    });
  }

  function changeModel(modelId: string) {
    const next = models.find((item) => item.id === modelId);
    if (!next) return;
    setModel(modelId);
    if (!next.efforts.includes(effort)) setEffort(defaultEffort(next.efforts));
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <MessageList messages={messages} pending={pending} />
      {error ? (
        <div className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-between gap-3 px-4 text-sm text-destructive">
          <p>{publicChatMessage(error.message)}</p>
          <Button type="button" size="sm" variant="outline" onClick={retry}>
            다시 시도
          </Button>
        </div>
      ) : null}
      <Composer
        input={input}
        model={model}
        effort={activeEffort}
        models={models}
        pending={pending}
        disabled={!selected?.configured}
        onInputChange={setInput}
        onModelChange={changeModel}
        onEffortChange={setEffort}
        onSubmit={submit}
        onStop={stop}
      />
    </div>
  );
}

function ChatApp({
  initial,
  models,
}: {
  initial: ChatArchive | null;
  models: ChatModel[];
}) {
  const defaultModel = models.find((item) => item.configured) ?? models[0];
  const [archive, setArchive] = useState<ChatArchive>(() => {
    const base =
      initial && initial.chats.length > 0
        ? initial
        : { activeId: "", chats: defaultModel ? [createChat(defaultModel)] : [] };
    const chats = base.chats.map((chat) => alignChat(chat, models));
    return { activeId: chats.some((chat) => chat.id === base.activeId) ? base.activeId : chats[0]?.id ?? "", chats };
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = archive.chats.find((chat) => chat.id === archive.activeId) ?? archive.chats[0];

  useEffect(() => {
    if (archive.chats.length === 0) return;
    void saveChatArchive(archive).catch(() => undefined);
  }, [archive]);

  const onUpdate = useCallback((next: StoredChat) => {
    setArchive((prev) => {
      const current = prev.chats.find((chat) => chat.id === next.id);
      if (!current) return prev;
      const merged: StoredChat = {
        ...next,
        title: current.titleEdited ? current.title : next.title,
        titleEdited: current.titleEdited,
        lastAskedAt: next.lastAskedAt ?? current.lastAskedAt,
      };
      if (signature(current) === signature(merged)) return prev;
      return {
        ...prev,
        chats: prev.chats.map((chat) => (chat.id === next.id ? merged : chat)),
      };
    });
  }, []);

  function selectChat(id: string) {
    setArchive((prev) => ({ ...prev, activeId: id }));
    setMobileOpen(false);
  }

  function startNew() {
    if (!active || active.messages.length === 0) {
      setMobileOpen(false);
      return;
    }
    const model = models.find((item) => item.id === active.model) ?? defaultModel;
    if (!model) return;
    const chat = createChat(model);
    setArchive((prev) => ({
      activeId: chat.id,
      chats: [chat, ...prev.chats],
    }));
    setMobileOpen(false);
  }

  function renameChat(id: string, title: string) {
    setArchive((prev) => ({
      ...prev,
      chats: prev.chats.map((chat) =>
        chat.id === id ? { ...chat, title, titleEdited: true } : chat,
      ),
    }));
  }

  function removeChat(id: string) {
    setArchive((prev) => {
      const chats = prev.chats.filter((chat) => chat.id !== id);
      if (chats.length === 0) {
        if (!defaultModel) return prev;
        const chat = createChat(defaultModel);
        return { activeId: chat.id, chats: [chat] };
      }
      return {
        activeId: prev.activeId === id ? chats[0].id : prev.activeId,
        chats,
      };
    });
  }

  if (!defaultModel || !active) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
        모델을 불러오지 못했습니다.
      </div>
    );
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-background text-foreground">
      <Sidebar
        chats={archive.chats}
        activeId={active.id}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onSelect={selectChat}
        onNew={startNew}
        onDelete={removeChat}
        onRename={renameChat}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center px-2 py-2 md:hidden">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="대화 목록"
            onClick={() => setMobileOpen(true)}
          >
            <PanelLeft />
          </Button>
        </div>
        <ChatThread
          key={active.id}
          chat={active}
          models={models}
          onUpdate={onUpdate}
        />
      </main>
    </div>
  );
}

function subscribeToNothing() {
  return () => {};
}

export function ChatScreen() {
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const [models, setModels] = useState<ChatModel[] | null>(null);
  const [archive, setArchive] = useState<ChatArchive | null | undefined>(undefined);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/chat/providers", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("models");
        return (await response.json()) as { models: ChatModel[] };
      })
      .then((data) => setModels(data.models))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setModels(fallbackModels);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadChatArchive()
      .then((value) => {
        if (!cancelled) setArchive(value);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStorageError(error instanceof Error ? error.message : "저장소를 불러오지 못했습니다.");
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (!hydrated || models === null || (archive === undefined && !storageError)) {
    return (
      <div className="flex h-dvh items-center justify-center bg-background text-sm text-muted-foreground">
        불러오는 중
      </div>
    );
  }

  if (storageError || archive === undefined) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-sm text-muted-foreground">
        <p>{storageError ?? "저장소를 불러오지 못했습니다."}</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setStorageError(null);
            setArchive(undefined);
            setAttempt((current) => current + 1);
          }}
        >
          다시 시도
        </Button>
      </div>
    );
  }

  return <ChatApp initial={archive} models={models} />;
}
