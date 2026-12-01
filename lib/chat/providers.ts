export const providerIds = ["gemini", "openai", "anthropic"] as const;

export type ProviderId = (typeof providerIds)[number];

export const providerLabels: Record<ProviderId, string> = {
  gemini: "Gemini",
  openai: "ChatGPT",
  anthropic: "Claude",
};

export type ProviderStatus = {
  id: ProviderId;
  label: string;
  model: string;
  configured: boolean;
};

export function isProviderId(value: unknown): value is ProviderId {
  return (
    typeof value === "string" && providerIds.includes(value as ProviderId)
  );
}
