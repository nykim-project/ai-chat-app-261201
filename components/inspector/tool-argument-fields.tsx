"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ToolField } from "@/lib/inspector/tool-fields";

function FieldLabel({ id, field }: { id: string; field: ToolField }) {
  return (
    <Label htmlFor={id}>
      {field.label}
      {field.required ? " 필수" : ""}
    </Label>
  );
}

function ArgumentField({
  field,
  value,
  onChange,
}: {
  field: ToolField;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  if (field.kind === "boolean") {
    return (
      <label htmlFor={id} className="flex items-center gap-2 text-sm">
        <input
          id={id}
          type="checkbox"
          className="size-4 accent-primary"
          checked={value === "true"}
          onChange={(event) => onChange(event.target.checked ? "true" : "false")}
        />
        <span>
          {field.label}
          {field.required ? " 필수" : ""}
        </span>
      </label>
    );
  }
  if (field.kind === "enum" && field.options) {
    const items = field.options.map((option) => ({ value: option, label: option }));
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel id={id} field={field} />
        <Select
          items={items}
          value={value}
          onValueChange={(next) => {
            if (typeof next === "string") onChange(next);
          }}
        >
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder={field.description ?? "선택"} />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {field.description ? <p className="text-xs text-muted-foreground">{field.description}</p> : null}
      </div>
    );
  }
  if (field.kind === "text" || field.kind === "json") {
    return (
      <div className="flex flex-col gap-1.5">
        <FieldLabel id={id} field={field} />
        <Textarea
          id={id}
          value={value}
          spellCheck={false}
          placeholder={field.kind === "json" ? "{}" : field.description}
          className="min-h-20 text-sm"
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel id={id} field={field} />
      <Input
        id={id}
        type={field.kind === "number" ? "number" : "text"}
        value={value}
        inputMode={field.kind === "number" ? "decimal" : undefined}
        placeholder={field.description}
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function ToolArgumentFields({
  fields,
  values,
  onChange,
}: {
  fields: ToolField[];
  values: Record<string, string>;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {fields.map((field) => (
        <ArgumentField
          key={field.name}
          field={field}
          value={values[field.name] ?? ""}
          onChange={(next) => onChange(field.name, next)}
        />
      ))}
    </div>
  );
}
