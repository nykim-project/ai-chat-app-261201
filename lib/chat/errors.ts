export const chatErrors = {
  unauthorized: {
    status: 401,
    code: "unauthorized",
    message: "API 키가 올바르지 않습니다.",
  },
  forbidden: {
    status: 403,
    code: "forbidden",
    message: "이 모델에 접근할 수 없습니다.",
  },
  rateLimited: {
    status: 429,
    code: "rate_limited",
    message: "요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
  },
  providerError: {
    status: 502,
    code: "provider_error",
    message: "모델 서비스에 문제가 있습니다.",
  },
  unavailable: {
    status: 502,
    code: "provider_error",
    message: "응답을 받지 못했습니다.",
  },
  invalidRequest: {
    status: 400,
    code: "invalid_request",
    message: "요청 형식이 올바르지 않습니다.",
  },
  notConfigured: {
    status: 400,
    code: "not_configured",
    message: "선택한 모델의 API 키 또는 모델 이름이 설정되지 않았습니다.",
  },
  empty: {
    status: 400,
    code: "invalid_request",
    message: "보낼 메시지가 없습니다.",
  },
} as const;

export type ChatErrorBody = {
  code: string;
  message: string;
};

const publicMessages = new Set<string>(
  Object.values(chatErrors).map((error) => error.message),
);

export function publicChatMessage(message: unknown): string {
  if (typeof message === "string" && publicMessages.has(message)) {
    return message;
  }

  return chatErrors.unavailable.message;
}
