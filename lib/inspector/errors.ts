export type InspectorFailure = {
  status: number;
  code: string;
  message: string;
};

export const inspectorErrors = {
  unauthorized: {
    status: 401,
    code: "unauthorized",
    message: "MCP 서버 인증에 실패했습니다.",
  },
  forbidden: {
    status: 403,
    code: "forbidden",
    message: "MCP 서버가 요청을 거부했습니다.",
  },
  rateLimited: {
    status: 429,
    code: "rate_limited",
    message: "요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
  },
  unavailable: {
    status: 502,
    code: "provider_error",
    message: "MCP 서버에 연결하지 못했습니다.",
  },
  notFound: {
    status: 404,
    code: "not_found",
    message: "연결이 없습니다. 다시 연결하세요.",
  },
  invalid: {
    status: 400,
    code: "invalid_request",
    message: "요청 형식이 올바르지 않습니다.",
  },
} as const satisfies Record<string, InspectorFailure>;

function httpStatus(error: unknown) {
  if (typeof error !== "object" || error === null || !("status" in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

function safeDetail(error: unknown, secrets: string[]) {
  if (!(error instanceof Error)) return undefined;
  const message = error.message.trim();
  if (!message || message.length > 240) return undefined;
  if (secrets.some((secret) => secret.length > 0 && message.includes(secret))) return undefined;
  return message;
}

export function mapInspectorError(error: unknown, secrets: string[] = []): InspectorFailure {
  const status = httpStatus(error);
  if (status === 401) return inspectorErrors.unauthorized;
  if (status === 403) return inspectorErrors.forbidden;
  if (status === 429) return inspectorErrors.rateLimited;
  if (status != null && status >= 500) return inspectorErrors.unavailable;
  const detail = safeDetail(error, secrets);
  if (!detail) return inspectorErrors.unavailable;
  return { ...inspectorErrors.unavailable, message: detail };
}

export function jsonError(error: InspectorFailure) {
  return Response.json({ code: error.code, message: error.message }, { status: error.status });
}
