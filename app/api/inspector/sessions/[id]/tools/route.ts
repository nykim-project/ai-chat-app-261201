import { connection } from "next/server";

import { inspectorErrors, jsonError } from "@/lib/inspector/errors";
import { callSessionTool, listSessionTools } from "@/lib/inspector/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const listed = await listSessionTools(id);
  if (!listed.ok) return jsonError(listed.error);
  return Response.json({ tools: listed.value });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = undefined;
  }
  if (typeof body !== "object" || body === null || !("name" in body) || typeof body.name !== "string") {
    return jsonError(inspectorErrors.invalid);
  }
  const args = "arguments" in body ? body.arguments : {};
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    return jsonError(inspectorErrors.invalid);
  }
  const called = await callSessionTool(id, body.name, args as Record<string, unknown>);
  if (!called.ok) return jsonError(called.error);
  return Response.json(called.value);
}
