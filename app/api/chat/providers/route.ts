import { connection } from "next/server";

import { listChatModels } from "@/lib/ai/models";

export async function GET() {
  await connection();
  return Response.json({ models: listChatModels() });
}
