import type { UIMessage } from "ai";

import {
  defaultEffort,
  isEffortId,
  type ChatModel,
  type EffortId,
} from "@/lib/chat/models";
import { isProviderId, type ProviderId } from "@/lib/chat/providers";
import { lastUserMessage, messageText } from "@/lib/chat/text";

export const CHAT_STORAGE_KEY = "ai-chat-app:session";
const MAX_CHATS = 40;
const MAX_MESSAGES = 40;

export type StoredChat = {
  id: string;
  title: string;
  titleEdited: boolean;
  updatedAt: number;
  lastAskedAt?: number;
  provider: ProviderId;
  model: string;
  effort: EffortId;
  messages: UIMessage[];
};

export type ChatArchive = {
  activeId: string;
  chats: StoredChat[];
};

function isStoredMessage(value: unknown): value is UIMessage {
  if (!value || typeof value !== "object") return false;
  const message = value as UIMessage;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    Array.isArray(message.parts)
  );
}

export function createChat(model: ChatModel): StoredChat {
  return {
    id: crypto.randomUUID(),
    title: "새 대화",
    titleEdited: false,
    updatedAt: Date.now(),
    provider: model.provider,
    model: model.id,
    effort: defaultEffort(model.efforts),
    messages: [],
  };
}

export function alignChat(chat: StoredChat, models: ChatModel[]): StoredChat {
  const known = models.find((model) => model.id === chat.model);
  const next =
    known ??
    models.find((model) => model.configured && model.provider === chat.provider) ??
    models.find((model) => model.configured);
  if (!next) return chat;

  const effort = next.efforts.includes(chat.effort) ? chat.effort : defaultEffort(next.efforts);
  if (chat.model === next.id && chat.provider === next.provider && chat.effort === effort) {
    return chat;
  }

  return { ...chat, model: next.id, provider: next.provider, effort };
}

export function chatTitle(messages: UIMessage[]) {
  const first = messages.find((message) => message.role === "user");
  const compact = (first ? messageText(first) : "").trim().replace(/\s+/g, " ");
  if (!compact) return "새 대화";
  return compact.length > 28 ? `${compact.slice(0, 28)}…` : compact;
}

function toStoredChat(value: Record<string, unknown>): StoredChat | null {
  if (
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    typeof value.updatedAt !== "number" ||
    !isProviderId(value.provider) ||
    !Array.isArray(value.messages)
  ) {
    return null;
  }

  const messages = value.messages.filter(isStoredMessage).slice(-MAX_MESSAGES);
  const hasUser = Boolean(lastUserMessage(messages));

  return {
    id: value.id,
    title: value.title,
    titleEdited: value.titleEdited === true,
    updatedAt: value.updatedAt,
    lastAskedAt:
      typeof value.lastAskedAt === "number" ? value.lastAskedAt : hasUser ? value.updatedAt : undefined,
    provider: value.provider,
    model: typeof value.model === "string" ? value.model : "",
    effort: isEffortId(value.effort) ? value.effort : "medium",
    messages,
  };
}

export function readArchiveSnapshot() {
  return localStorage.getItem(CHAT_STORAGE_KEY) ?? "";
}

export function parseArchive(raw: string): ChatArchive | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<ChatArchive> & {
      provider?: unknown;
      messages?: unknown;
    };

    if (Array.isArray(parsed.chats)) {
      const chats = parsed.chats
        .map((chat) => (chat && typeof chat === "object" ? toStoredChat(chat as Record<string, unknown>) : null))
        .filter((chat): chat is StoredChat => chat !== null)
        .slice(0, MAX_CHATS);

      if (chats.length === 0) return null;
      const activeId = chats.some((chat) => chat.id === parsed.activeId)
        ? parsed.activeId!
        : chats[0].id;
      return { activeId, chats };
    }

    if (!isProviderId(parsed.provider) || !Array.isArray(parsed.messages)) {
      return null;
    }

    const messages = parsed.messages.filter(isStoredMessage);
    const chat = toStoredChat({
      id: crypto.randomUUID(),
      title: chatTitle(messages),
      updatedAt: Date.now(),
      provider: parsed.provider,
      messages,
    });
    if (!chat) return null;
    return { activeId: chat.id, chats: [chat] };
  } catch {
    return null;
  }
}

export function clipArchive(archive: ChatArchive): ChatArchive {
  const chats = archive.chats.slice(0, MAX_CHATS).map((chat) => ({
    ...chat,
    messages: chat.messages.filter(isStoredMessage).slice(-MAX_MESSAGES),
  }));
  const activeId = chats.some((chat) => chat.id === archive.activeId)
    ? archive.activeId
    : (chats[0]?.id ?? "");
  return { activeId, chats };
}

export function saveArchive(archive: ChatArchive) {
  try {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(clipArchive(archive)));
  } catch {
    // The browser may reject the write when storage is full or disabled.
  }
}
