import { connection } from "next/server";

import { closeInspectorSession } from "@/lib/inspector/session";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  await closeInspectorSession(id);
  return Response.json({ ok: true });
}
