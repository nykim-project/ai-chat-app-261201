import { connection } from "next/server";

import { jsonError } from "@/lib/inspector/errors";
import { openInspectorSession } from "@/lib/inspector/session";

export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  const opened = await openInspectorSession(body);
  if (!opened.ok) return jsonError(opened.error);
  return Response.json({ sessionId: opened.value });
}
