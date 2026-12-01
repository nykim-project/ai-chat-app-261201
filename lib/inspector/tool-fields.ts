export type ToolFieldKind = "string" | "text" | "number" | "boolean" | "enum" | "json";

export type ToolField = {
  name: string;
  label: string;
  description?: string;
  required: boolean;
  kind: ToolFieldKind;
  integer?: boolean;
  options?: string[];
};

export type ToolForm =
  | { mode: "fields"; fields: ToolField[] }
  | { mode: "json" }
  | { mode: "none" };

const longName = /prompt|text|content|message|description|instruction|query|caption/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toField(name: string, property: unknown, required: boolean): ToolField | null {
  if (!isRecord(property)) return null;
  const description = typeof property.description === "string" ? property.description : undefined;
  const label = typeof property.title === "string" && property.title.trim() ? property.title : name;
  const base = { name, label, description, required };
  const enums = Array.isArray(property.enum) ? property.enum : undefined;
  if (enums && enums.length > 0 && enums.every((item) => typeof item === "string")) {
    return { ...base, kind: "enum", options: enums };
  }
  if (property.type === "boolean") return { ...base, kind: "boolean" };
  if (property.type === "number" || property.type === "integer") {
    return { ...base, kind: "number", integer: property.type === "integer" };
  }
  if (property.type === "array" || property.type === "object") return { ...base, kind: "json" };
  if (property.type !== "string" && property.type !== undefined) return null;
  const maxLength = typeof property.maxLength === "number" ? property.maxLength : undefined;
  const long =
    longName.test(name) ||
    (maxLength !== undefined && maxLength > 120) ||
    (description !== undefined && description.length > 80 && !property.format);
  return { ...base, kind: long ? "text" : "string" };
}

export function toolForm(schema: unknown): ToolForm {
  if (!isRecord(schema)) return schema === undefined ? { mode: "none" } : { mode: "json" };
  if (schema.oneOf || schema.anyOf || schema.allOf) return { mode: "json" };
  if (!isRecord(schema.properties)) {
    return schema.type === "object" ? { mode: "none" } : { mode: "json" };
  }
  const required = new Set(
    Array.isArray(schema.required)
      ? schema.required.filter((item): item is string => typeof item === "string")
      : [],
  );
  const fields: ToolField[] = [];
  for (const [name, property] of Object.entries(schema.properties)) {
    const field = toField(name, property, required.has(name));
    if (!field) return { mode: "json" };
    fields.push(field);
  }
  return fields.length === 0 ? { mode: "none" } : { mode: "fields", fields };
}

function fieldText(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value && typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return null;
    }
  }
  return null;
}

export function valuesFromPrompt(fields: ToolField[], prompt: string) {
  const text = prompt.trim();
  if (!text) return null;
  if (text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text) as unknown;
      if (isRecord(parsed)) {
        const values: Record<string, string> = {};
        for (const field of fields) {
          if (!(field.name in parsed)) continue;
          const next = fieldText(parsed[field.name]);
          if (next !== null) values[field.name] = next;
        }
        if (Object.keys(values).length > 0) return values;
      }
    } catch {
      // 문장이 JSON이 아니면 아래 규칙으로 나눈다.
    }
  }

  const values: Record<string, string> = {};
  let contentLines = 0;
  let matchedLines = 0;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    contentLines += 1;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*(.*)$/.exec(line.trim());
    if (!match) continue;
    if (!fields.some((field) => field.name === match[1])) continue;
    values[match[1]] = match[2];
    matchedLines += 1;
  }
  if (matchedLines > 0 && matchedLines === contentLines) return values;

  const textFields = fields.filter((field) => field.kind === "string" || field.kind === "text");
  const primary =
    textFields.find((field) => longName.test(field.name)) ?? (textFields.length === 1 ? textFields[0] : undefined);
  if (primary) return { [primary.name]: text };
  return null;
}

export function missingRequired(fields: ToolField[], values: Record<string, string>) {
  return fields.some((field) => field.required && field.kind !== "boolean" && !(values[field.name] ?? "").trim());
}

export function argumentsFromFields(
  fields: ToolField[],
  values: Record<string, string>,
): { ok: true; args: Record<string, unknown> } | { ok: false; error: string } {
  const args: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = values[field.name] ?? "";
    if (field.kind === "boolean") {
      if (raw === "true" || field.required) args[field.name] = raw === "true";
      continue;
    }
    if (!raw.trim()) {
      if (field.required) return { ok: false, error: `${field.label} 값을 입력하세요.` };
      continue;
    }
    if (field.kind === "number") {
      const value = Number(raw);
      if (!Number.isFinite(value) || (field.integer && !Number.isInteger(value))) {
        return { ok: false, error: `${field.label} 값을 숫자로 입력하세요.` };
      }
      args[field.name] = value;
      continue;
    }
    if (field.kind === "json") {
      try {
        args[field.name] = JSON.parse(raw);
      } catch {
        return { ok: false, error: `${field.label} 값은 JSON이어야 합니다.` };
      }
      continue;
    }
    args[field.name] = raw;
  }
  return { ok: true, args };
}
