import { connection } from "next/server";

import { inspectorErrors, jsonError } from "@/lib/inspector/errors";
import { listSessionResources, readSessionResource } from "@/lib/inspector/session";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const listed = await listSessionResources(id);
  if (!listed.ok) return jsonError(listed.error);
  return Response.json({ resources: listed.value });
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
  if (typeof body !== "object" || body === null || !("uri" in body) || typeof body.uri !== "string" || !body.uri.trim()) {
    return jsonError(inspectorErrors.invalid);
  }
  const read = await readSessionResource(id, body.uri);
  if (!read.ok) return jsonError(read.error);
  return Response.json(read.value);
}
