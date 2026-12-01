import { APICallError } from "ai";

import { chatErrors, type ChatErrorBody } from "@/lib/chat/errors";

export function mapChatError(error: unknown): ChatErrorBody & { status: number } {
  const statusCode = APICallError.isInstance(error) ? error.statusCode : undefined;

  if (statusCode === 401) {
    return { ...chatErrors.unauthorized };
  }

  if (statusCode === 403) {
    return { ...chatErrors.forbidden };
  }

  if (statusCode === 429) {
    return { ...chatErrors.rateLimited };
  }

  if (statusCode != null && statusCode >= 500) {
    return { ...chatErrors.providerError };
  }

  return { ...chatErrors.unavailable };
}
