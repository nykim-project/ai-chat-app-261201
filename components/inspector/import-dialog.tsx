"use client";

import { useId, useRef, useState, type FormEvent } from "react";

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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ImportDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (raw: string) => string | null | Promise<string | null>;
}) {
  const formId = useId();
  const fieldId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function apply(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) {
      setError("JSON을 입력하세요.");
      return;
    }
    setError(await onImport(text));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 sm:max-w-lg">
        <DialogHeader className="pr-8">
          <DialogTitle>설정 가져오기</DialogTitle>
          <DialogDescription>mcpServers JSON으로 서버 목록을 바꿉니다.</DialogDescription>
        </DialogHeader>
        <form id={formId} className="flex min-h-0 flex-col gap-3" onSubmit={apply}>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId}>JSON</Label>
            <Textarea
              id={fieldId}
              value={text}
              spellCheck={false}
              className="min-h-48 font-mono text-xs"
              onChange={(event) => {
                setError(null);
                setText(event.target.value);
              }}
            />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void file.text().then(
                (raw) => {
                  setError(null);
                  setText(raw);
                },
                () => setError("파일을 읽지 못했습니다."),
              );
            }}
          />
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
            파일 선택
          </Button>
          <DialogClose render={<Button variant="outline" type="button" />}>취소</DialogClose>
          <Button type="submit" form={formId}>
            가져오기
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
