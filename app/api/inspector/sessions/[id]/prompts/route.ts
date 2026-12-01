import { connection } from "next/server";

import { inspectorErrors, jsonError } from "@/lib/inspector/errors";
import { getSessionPrompt, listSessionPrompts } from "@/lib/inspector/session";

function stringArguments(value: unknown) {
  if (value === undefined) return {};
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const args: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry !== "string") return null;
    args[key] = entry;
  }
  return args;
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const listed = await listSessionPrompts(id);
  if (!listed.ok) return jsonError(listed.error);
  return Response.json({ prompts: listed.value });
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
  const args = stringArguments("arguments" in body ? body.arguments : undefined);
  if (!args) return jsonError(inspectorErrors.invalid);
  const prompt = await getSessionPrompt(id, body.name, args);
  if (!prompt.ok) return jsonError(prompt.error);
  return Response.json(prompt.value);
}
