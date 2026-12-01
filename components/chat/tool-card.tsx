"use client";

import { getToolName, type DynamicToolUIPart, type ToolUIPart } from "ai";
import { Wrench } from "lucide-react";

import { SvgPreview } from "@/components/inspector/svg-preview";
import { svgMarkups } from "@/lib/inspector/svg";
import { cn } from "cn";

function stateLabel(state: string) {
  if (state === "output-available") return "완료";
  if (state === "output-error" || state === "output-denied") return "실패";
  if (state === "input-streaming") return "인자 준비 중";
  return "실행 중";
}

function resultText(output: unknown) {
  if (output && typeof output === "object" && "text" in output && typeof output.text === "string") {
    return output.text;
  }
  if (typeof output === "string") return output;
  try {
    return JSON.stringify(output, null, 2);
  } catch {
    return "";
  }
}

function Parameters({ input }: { input: unknown }) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return (
      <pre className="overflow-auto font-mono text-xs break-words whitespace-pre-wrap">
        {input == null ? "" : JSON.stringify(input, null, 2)}
      </pre>
    );
  }
  const entries = Object.entries(input);
  if (entries.length === 0) return <p className="text-xs text-muted-foreground">인자 없음</p>;
  return (
    <dl className="flex flex-col gap-1.5">
      {entries.map(([key, value]) => (
        <div key={key} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-2 text-xs">
          <dt className="truncate font-medium text-muted-foreground">{key}</dt>
          <dd className="break-words whitespace-pre-wrap">
            {typeof value === "string" ? value : JSON.stringify(value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ToolCard({ part }: { part: ToolUIPart | DynamicToolUIPart }) {
  const name = getToolName(part);
  const failed = part.state === "output-error" || part.state === "output-denied";
  const text = part.state === "output-available" ? resultText(part.output) : "";
  const images = text ? svgMarkups(text) : [];

  return (
    <section className="rounded-xl border bg-card p-3">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Wrench className="size-4 text-muted-foreground" />
        <span className="min-w-0 truncate">{name}</span>
        <span className={cn("ml-auto text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
          {stateLabel(part.state)}
        </span>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        <p className="text-xs font-medium text-muted-foreground">매개변수</p>
        <Parameters input={"input" in part ? part.input : undefined} />
      </div>
      {part.state === "output-error" ? (
        <p className="mt-3 text-sm text-destructive">{part.errorText}</p>
      ) : null}
      {part.state === "output-available" ? (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-xs font-medium text-muted-foreground">결과</p>
          {images.map((markup) => (
            <SvgPreview key={markup} markup={markup} />
          ))}
          {text ? (
            <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs break-words whitespace-pre-wrap">
              {text}
            </pre>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
