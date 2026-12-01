"use client";

import { BookOpen, Play, Send } from "lucide-react";
import { useId, useState } from "react";

import { SvgPreview } from "@/components/inspector/svg-preview";
import { ToolArgumentFields } from "@/components/inspector/tool-argument-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { svgMarkups } from "@/lib/inspector/svg";
import { argumentsFromFields, missingRequired, toolForm, valuesFromPrompt } from "@/lib/inspector/tool-fields";
import type {
  InspectorPrompt,
  InspectorResource,
  InspectorResult,
  InspectorTab,
  InspectorTool,
} from "@/lib/inspector/types";
import { cn } from "cn";

function ToolRequest({
  tool,
  result,
  onResult,
  onRunTool,
}: {
  tool: InspectorTool | null;
  result: InspectorResult | null;
  onResult: (result: InspectorResult) => void;
  onRunTool: (name: string, args: Record<string, unknown>) => Promise<InspectorResult>;
}) {
  const jsonId = useId();
  const promptId = useId();
  const form = toolForm(tool?.inputSchema);
  const toolName = tool?.name ?? "";
  const [prompt, setPrompt] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [jsonText, setJsonText] = useState("{\n}");
  const [busy, setBusy] = useState(false);

  function changePrompt(next: string) {
    setPrompt(next);
    if (form.mode === "json" && next.trim().startsWith("{")) {
      setJsonText(next);
      return;
    }
    if (form.mode !== "fields") return;
    const filled = valuesFromPrompt(form.fields, next);
    if (filled) setValues((current) => ({ ...current, ...filled }));
  }

  async function valuesForRun() {
    if (form.mode !== "fields") return values;
    const filled = prompt.trim() ? valuesFromPrompt(form.fields, prompt) : null;
    const merged = filled ? { ...values, ...filled } : values;
    if (!prompt.trim() || !missingRequired(form.fields, merged)) {
      if (filled) setValues(merged);
      return merged;
    }
    const response = await fetch("/api/inspector/fill", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: toolName,
        prompt,
        fields: form.fields.map((field) => ({
          name: field.name,
          description: field.description,
          required: field.required,
          kind: field.kind,
          options: field.options,
        })),
      }),
    });
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      data = undefined;
    }
    if (!response.ok) {
      const message =
        typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
          ? data.message
          : "프롬프트로 인자를 채우지 못했습니다.";
      throw new Error(message);
    }
    const remote =
      typeof data === "object" && data !== null && "values" in data && typeof data.values === "object" && data.values
        ? (data.values as Record<string, unknown>)
        : null;
    if (!remote) throw new Error("프롬프트로 인자를 채우지 못했습니다.");
    const next: Record<string, string> = { ...merged };
    for (const field of form.fields) {
      const value = remote[field.name];
      if (typeof value === "string" && value.trim()) next[field.name] = value;
    }
    setValues(next);
    return next;
  }

  async function run() {
    if (!tool || busy) return;
    setBusy(true);
    try {
      let args: Record<string, unknown> = {};
      if (form.mode === "json") {
        let value: unknown;
        try {
          value = JSON.parse(jsonText.trim() ? jsonText : "{}");
        } catch {
          onResult({ tone: "error", body: "인자는 JSON이어야 합니다." });
          return;
        }
        if (typeof value !== "object" || value === null || Array.isArray(value)) {
          onResult({ tone: "error", body: "인자는 JSON 객체여야 합니다." });
          return;
        }
        args = value as Record<string, unknown>;
      } else if (form.mode === "fields") {
        const nextValues = await valuesForRun();
        const parsed = argumentsFromFields(form.fields, nextValues);
        if (!parsed.ok) {
          onResult({ tone: "error", body: parsed.error });
          return;
        }
        args = parsed.args;
      }
      onResult(await onRunTool(tool.name, args));
    } catch (error) {
      onResult(failure(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">{tool?.name ?? "도구"}</h3>
        <p className="text-sm text-muted-foreground">{tool?.description ?? "항목을 선택하세요."}</p>
      </div>
      {form.mode === "fields" || form.mode === "json" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={promptId}>프롬프트</Label>
          <Textarea
            id={promptId}
            value={prompt}
            disabled={!tool}
            placeholder="문장으로 입력하면 아래 인자에 채워집니다."
            className="min-h-20 text-sm"
            onChange={(event) => changePrompt(event.target.value)}
          />
        </div>
      ) : null}
      {form.mode === "fields" ? (
        <ToolArgumentFields
          fields={form.fields}
          values={values}
          onChange={(name, value) => setValues((current) => ({ ...current, [name]: value }))}
        />
      ) : null}
      {form.mode === "json" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={jsonId}>인자</Label>
          <Textarea
            id={jsonId}
            value={jsonText}
            disabled={!tool}
            spellCheck={false}
            className="min-h-28 font-mono text-xs"
            onChange={(event) => setJsonText(event.target.value)}
          />
        </div>
      ) : null}
      <Button type="button" disabled={!tool || busy} onClick={() => void run()}>
        <Play />
        실행
      </Button>
      <ResultBlock result={result} />
    </div>
  );
}

function ResultBlock({ result }: { result: InspectorResult | null }) {
  const images = result && result.tone !== "error" ? svgMarkups(result.body) : [];
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">결과</span>
      {images.map((markup) => (
        <SvgPreview key={markup} markup={markup} />
      ))}
      <pre
        className={cn(
          "min-h-28 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs break-words whitespace-pre-wrap",
          images.length > 0 ? "max-h-40" : "",
          result?.tone === "error" ? "border-destructive/40 text-destructive" : "",
        )}
      >
        {result?.body ?? ""}
      </pre>
    </div>
  );
}

function failure(error: unknown): InspectorResult {
  return {
    tone: "error",
    body: error instanceof Error ? error.message : "요청에 실패했습니다.",
  };
}

function ResourceRequest({
  resource,
  result,
  onResult,
  onReadResource,
}: {
  resource: InspectorResource | null;
  result: InspectorResult | null;
  onResult: (result: InspectorResult) => void;
  onReadResource: (uri: string) => Promise<InspectorResult>;
}) {
  const uriId = useId();
  const [uri, setUri] = useState(resource?.uri ?? "");
  const [busy, setBusy] = useState(false);

  async function read() {
    if (!resource || busy) return;
    const next = uri.trim();
    if (!next) {
      onResult({ tone: "error", body: "URI를 입력하세요." });
      return;
    }
    setBusy(true);
    try {
      onResult(await onReadResource(next));
    } catch (error) {
      onResult(failure(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">{resource?.name ?? "리소스"}</h3>
        <p className="text-sm text-muted-foreground">
          {resource?.description ?? "항목을 선택하세요."}
        </p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={uriId}>URI</Label>
        <Input
          id={uriId}
          value={uri}
          disabled={!resource}
          spellCheck={false}
          className="font-mono text-xs"
          onChange={(event) => setUri(event.target.value)}
        />
      </div>
      {resource?.mimeType ? (
        <p className="text-xs text-muted-foreground">{resource.mimeType}</p>
      ) : null}
      <Button type="button" disabled={!resource || busy} onClick={() => void read()}>
        <BookOpen />
        읽기
      </Button>
      <ResultBlock result={result} />
    </div>
  );
}

function PromptRequest({
  prompt,
  result,
  onResult,
  onGetPrompt,
}: {
  prompt: InspectorPrompt | null;
  result: InspectorResult | null;
  onResult: (result: InspectorResult) => void;
  onGetPrompt: (name: string, args: Record<string, string>) => Promise<InspectorResult>;
}) {
  const baseId = useId();
  const args = prompt?.arguments ?? [];
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function request() {
    if (!prompt || busy) return;
    const missing = args.find((arg) => arg.required && !(values[arg.name] ?? "").trim());
    if (missing) {
      onResult({ tone: "error", body: `${missing.name} 값을 입력하세요.` });
      return;
    }
    const promptArguments = Object.fromEntries(args.map((arg) => [arg.name, values[arg.name] ?? ""]));
    setBusy(true);
    try {
      onResult(await onGetPrompt(prompt.name, promptArguments));
    } catch (error) {
      onResult(failure(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-medium">{prompt?.name ?? "프롬프트"}</h3>
        <p className="text-sm text-muted-foreground">
          {prompt?.description ?? "항목을 선택하세요."}
        </p>
      </div>
      {prompt && args.length === 0 ? null : (
        <div className="flex flex-col gap-3">
          {prompt
            ? args.map((arg) => {
                const id = `${baseId}-${arg.name}`;
                return (
                  <div key={arg.name} className="flex flex-col gap-1.5">
                    <Label htmlFor={id}>
                      {arg.name}
                      {arg.required ? " 필수" : ""}
                    </Label>
                    <Input
                      id={id}
                      value={values[arg.name] ?? ""}
                      placeholder={arg.description}
                      onChange={(event) =>
                        setValues((current) => ({ ...current, [arg.name]: event.target.value }))
                      }
                    />
                  </div>
                );
              })
            : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${baseId}-empty`}>인자</Label>
                <Input id={`${baseId}-empty`} disabled placeholder="항목을 선택하세요" />
              </div>
            )}
        </div>
      )}
      <Button type="button" disabled={!prompt || busy} onClick={() => void request()}>
        <Send />
        요청
      </Button>
      <ResultBlock result={result} />
    </div>
  );
}

export function RequestPane({
  tab,
  tool,
  resource,
  prompt,
  result,
  onResult,
  onRunTool,
  onReadResource,
  onGetPrompt,
}: {
  tab: InspectorTab;
  tool: InspectorTool | null;
  resource: InspectorResource | null;
  prompt: InspectorPrompt | null;
  result: InspectorResult | null;
  onResult: (result: InspectorResult) => void;
  onRunTool: (name: string, args: Record<string, unknown>) => Promise<InspectorResult>;
  onReadResource: (uri: string) => Promise<InspectorResult>;
  onGetPrompt: (name: string, args: Record<string, string>) => Promise<InspectorResult>;
}) {
  if (tab === "resources") {
    return (
      <ResourceRequest resource={resource} result={result} onResult={onResult} onReadResource={onReadResource} />
    );
  }
  if (tab === "prompts") {
    return <PromptRequest prompt={prompt} result={result} onResult={onResult} onGetPrompt={onGetPrompt} />;
  }
  return <ToolRequest key={tool?.name ?? "none"} tool={tool} result={result} onResult={onResult} onRunTool={onRunTool} />;
}
