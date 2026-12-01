import { generateObject, jsonSchema } from "ai";
import { connection } from "next/server";

import { mapChatError } from "@/lib/ai/map-error";
import { listChatModels, resolveModel } from "@/lib/ai/models";
import { chatErrors } from "@/lib/chat/errors";

type FillField = {
  name: string;
  description?: string;
  required: boolean;
  kind: string;
  options?: string[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fieldsOf(value: unknown): FillField[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 24) return null;
  const fields: FillField[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.name !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(item.name)) {
      return null;
    }
    const options = Array.isArray(item.options)
      ? item.options.filter((option): option is string => typeof option === "string").slice(0, 20)
      : undefined;
    fields.push({
      name: item.name,
      required: item.required === true,
      kind: typeof item.kind === "string" ? item.kind : "string",
      ...(typeof item.description === "string" ? { description: item.description.slice(0, 300) } : {}),
      ...(options && options.length > 0 ? { options } : {}),
    });
  }
  return fields;
}

export async function POST(request: Request) {
  await connection();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(chatErrors.invalidRequest, { status: chatErrors.invalidRequest.status });
  }
  if (!isRecord(body) || typeof body.prompt !== "string" || typeof body.name !== "string") {
    return Response.json(chatErrors.invalidRequest, { status: chatErrors.invalidRequest.status });
  }
  const prompt = body.prompt.trim().slice(0, 4000);
  const fields = fieldsOf(body.fields);
  if (!prompt || !fields) {
    return Response.json(chatErrors.invalidRequest, { status: chatErrors.invalidRequest.status });
  }

  const model = listChatModels().find((item) => item.configured);
  if (!model) {
    return Response.json(chatErrors.notConfigured, { status: chatErrors.notConfigured.status });
  }
  const resolved = resolveModel(model.id);
  if (!resolved.ok) {
    return Response.json(resolved.error, { status: resolved.status });
  }

  const required = fields.filter((field) => field.required).map((field) => field.name);
  const guide = fields
    .map((field) => {
      const extra = [field.kind, field.required ? "필수" : "선택", field.options?.join("/")].filter(Boolean).join(", ");
      return `- ${field.name} (${extra})${field.description ? `: ${field.description}` : ""}`;
    })
    .join("\n");

  try {
    const result = await generateObject({
      model: resolved.model,
      abortSignal: request.signal,
      schema: jsonSchema<Record<string, string>>({
        type: "object",
        properties: Object.fromEntries(fields.map((field) => [field.name, { type: "string" }])),
        ...(required.length > 0 ? { required } : {}),
      }),
      prompt: [
        `도구 "${body.name.slice(0, 120)}"의 인자를 사용자 문장에서 채우세요.`,
        "값은 문자열로 반환하세요. 문장에 없는 선택 인자는 빈 문자열로 두세요.",
        "불리언은 true 또는 false, 숫자는 숫자 문자열, 열거형은 허용된 값 중 하나를 쓰세요.",
        guide,
        "",
        prompt,
      ].join("\n"),
    });
    const values: Record<string, string> = {};
    for (const field of fields) {
      const value = result.object[field.name];
      if (typeof value === "string") values[field.name] = value;
    }
    return Response.json({ values });
  } catch (error) {
    const mapped = mapChatError(error);
    return Response.json({ code: mapped.code, message: mapped.message }, { status: mapped.status });
  }
}
