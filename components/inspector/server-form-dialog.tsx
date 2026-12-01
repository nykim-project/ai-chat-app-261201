"use client";

import { useId, useState, type FormEvent } from "react";

import { PairFields } from "@/components/inspector/pair-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { normalizeDraft } from "@/lib/inspector/config";
import type { KeyValue, McpTransport, ServerDraft } from "@/lib/inspector/types";

const transports: { value: McpTransport; label: string }[] = [
  { value: "stdio", label: "stdio" },
  { value: "streamable-http", label: "Streamable HTTP" },
];

export function ServerFormDialog({
  open,
  title,
  initial,
  takenNames,
  onOpenChange,
  onSave,
}: {
  open: boolean;
  title: string;
  initial: ServerDraft;
  takenNames: string[];
  onOpenChange: (open: boolean) => void;
  onSave: (draft: ServerDraft) => void;
}) {
  const formId = useId();
  const nameId = useId();
  const transportId = useId();
  const commandId = useId();
  const argsId = useId();
  const cwdId = useId();
  const urlId = useId();
  const [name, setName] = useState(initial.name);
  const [transport, setTransport] = useState<McpTransport>(initial.transport);
  const [command, setCommand] = useState(initial.command);
  const [argsText, setArgsText] = useState(initial.args.join("\n"));
  const [cwd, setCwd] = useState(initial.cwd);
  const [env, setEnv] = useState<KeyValue[]>(initial.env);
  const [url, setUrl] = useState(initial.url);
  const [headers, setHeaders] = useState<KeyValue[]>(initial.headers);
  const [error, setError] = useState<string | null>(null);

  function save(event: FormEvent) {
    event.preventDefault();
    const parsed = normalizeDraft(
      { name, transport, command, argsText, env, cwd, url, headers },
      takenNames,
    );
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    onSave(parsed.servers[0]);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>이름과 전송 방식을 저장합니다.</DialogDescription>
        </DialogHeader>
        <form id={formId} className="-mx-1.5 flex min-h-0 flex-col gap-4 overflow-y-auto px-1.5 py-1.5" onSubmit={save}>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={nameId}>이름</Label>
            <Input
              id={nameId}
              value={name}
              autoFocus
              autoComplete="off"
              onChange={(event) => {
                setError(null);
                setName(event.target.value);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={transportId}>전송</Label>
            <Select
              items={transports}
              value={transport}
              onValueChange={(value) => {
                if (value !== "stdio" && value !== "streamable-http") return;
                setError(null);
                setTransport(value);
              }}
            >
              <SelectTrigger id={transportId} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {transports.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {transport === "stdio" ? (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={commandId}>명령</Label>
                <Input
                  id={commandId}
                  value={command}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setError(null);
                    setCommand(event.target.value);
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={argsId}>인자</Label>
                <Textarea
                  id={argsId}
                  value={argsText}
                  spellCheck={false}
                  placeholder="한 줄에 하나씩"
                  className="min-h-20 font-mono text-xs"
                  onChange={(event) => {
                    setError(null);
                    setArgsText(event.target.value);
                  }}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={cwdId}>작업 디렉터리</Label>
                <Input
                  id={cwdId}
                  value={cwd}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setError(null);
                    setCwd(event.target.value);
                  }}
                />
              </div>
              <PairFields
                label="환경 변수"
                pairs={env}
                onChange={(pairs) => {
                  setError(null);
                  setEnv(pairs);
                }}
              />
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={urlId}>URL</Label>
                <Input
                  id={urlId}
                  value={url}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="https://example.com/mcp"
                  onChange={(event) => {
                    setError(null);
                    setUrl(event.target.value);
                  }}
                />
              </div>
              <PairFields
                label="헤더"
                pairs={headers}
                onChange={(pairs) => {
                  setError(null);
                  setHeaders(pairs);
                }}
              />
            </>
          )}
        </form>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>취소</DialogClose>
          <Button type="submit" form={formId}>
            저장
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
