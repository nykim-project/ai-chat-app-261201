import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

import { chatErrors, type ChatErrorBody } from "@/lib/chat/errors";
import {
  effortsFor,
  listModelIds,
  type ChatModel,
  type EffortId,
} from "@/lib/chat/models";
import type { ProviderId } from "@/lib/chat/providers";

type ModelResult =
  | { ok: true; model: LanguageModel; provider: ProviderId; efforts: EffortId[] }
  | { ok: false; error: ChatErrorBody; status: number };

const keyNames: Record<ProviderId, string> = {
  gemini: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
};

function apiKey(provider: ProviderId) {
  return process.env[keyNames[provider]]?.trim() ?? "";
}

export function listChatModels(): ChatModel[] {
  const envModels = {
    gemini: process.env.GEMINI_MODEL,
    openai: process.env.OPENAI_MODEL,
    anthropic: process.env.ANTHROPIC_MODEL,
  };

  return listModelIds(envModels).map((model) => ({
    id: model.id,
    provider: model.provider,
    label: model.id,
    efforts: effortsFor(model.id, model.provider),
    configured: Boolean(apiKey(model.provider)),
  }));
}

export function resolveModel(modelId: string): ModelResult {
  const option = listChatModels().find((model) => model.id === modelId);
  const key = option ? apiKey(option.provider) : "";
  if (!option || !key || !option.configured) {
    return {
      ok: false,
      status: chatErrors.notConfigured.status,
      error: {
        code: chatErrors.notConfigured.code,
        message: chatErrors.notConfigured.message,
      },
    };
  }

  if (option.provider === "gemini") {
    return {
      ok: true,
      provider: option.provider,
      efforts: option.efforts,
      model: createGoogle({ apiKey: key })(option.id),
    };
  }

  if (option.provider === "openai") {
    return {
      ok: true,
      provider: option.provider,
      efforts: option.efforts,
      model: createOpenAI({ apiKey: key })(option.id),
    };
  }

  return {
    ok: true,
    provider: option.provider,
    efforts: option.efforts,
    model: createAnthropic({ apiKey: key })(option.id),
  };
}
