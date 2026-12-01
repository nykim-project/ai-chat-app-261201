import { providerIds, type ProviderId } from "@/lib/chat/providers";

export const effortIds = ["low", "medium", "high", "xhigh", "max"] as const;

export type EffortId = (typeof effortIds)[number];

export type ChatModel = {
  id: string;
  provider: ProviderId;
  label: string;
  efforts: EffortId[];
  configured: boolean;
};

const providerEfforts: Record<ProviderId, readonly EffortId[]> = {
  gemini: ["low", "medium", "high", "xhigh"],
  openai: ["low", "medium", "high", "xhigh", "max"],
  anthropic: ["low", "medium", "high", "xhigh", "max"],
};

const knownEfforts: Record<string, readonly EffortId[]> = {
  "gemini-4-hydrogen": ["low", "medium", "high", "xhigh"],
  "gpt-6.2-sol": ["low", "medium", "high", "xhigh", "max"],
  "gpt-6.2-astra": ["low", "medium", "high", "xhigh", "max"],
  "claude-opus-5-5": ["low", "medium", "high", "xhigh", "max"],
  "claude-sonnet-5-5": ["low", "medium", "high", "xhigh", "max"],
};

export const addedModels: { id: string; provider: ProviderId }[] = [
  { id: "gpt-6.2-astra", provider: "openai" },
  { id: "claude-sonnet-5-5", provider: "anthropic" },
];

export function isEffortId(value: unknown): value is EffortId {
  return typeof value === "string" && effortIds.includes(value as EffortId);
}

export function effortsFor(modelId: string, provider: ProviderId): EffortId[] {
  return [...(knownEfforts[modelId] ?? providerEfforts[provider])];
}

export function defaultEffort(efforts: readonly EffortId[]): EffortId {
  if (efforts.includes("medium")) return "medium";
  return efforts[0] ?? "medium";
}

export const fallbackModels: ChatModel[] = listModelIds({
  gemini: "gemini-4-hydrogen",
  openai: "gpt-6.2-sol",
  anthropic: "claude-opus-5-5",
}).map((model) => ({
  id: model.id,
  provider: model.provider,
  label: model.id,
  efforts: effortsFor(model.id, model.provider),
  configured: false,
}));

export function listModelIds(envModels: Record<ProviderId, string | undefined>) {
  const models: { id: string; provider: ProviderId }[] = [];

  for (const provider of providerIds) {
    const ids = [
      envModels[provider]?.trim(),
      ...addedModels.filter((model) => model.provider === provider).map((model) => model.id),
    ];

    for (const id of ids) {
      if (!id || models.some((model) => model.id === id)) continue;
      models.push({ id, provider });
    }
  }

  return models;
}
