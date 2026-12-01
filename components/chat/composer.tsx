"use client";

import { ArrowUp, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { isEffortId, type ChatModel, type EffortId } from "@/lib/chat/models";

export function Composer({
  input,
  model,
  effort,
  models,
  pending,
  disabled,
  onInputChange,
  onModelChange,
  onEffortChange,
  onSubmit,
  onStop,
}: {
  input: string;
  model: string;
  effort: EffortId;
  models: ChatModel[];
  pending: boolean;
  disabled: boolean;
  onInputChange: (value: string) => void;
  onModelChange: (modelId: string) => void;
  onEffortChange: (effort: EffortId) => void;
  onSubmit: () => void;
  onStop: () => void;
}) {
  const selected = models.find((item) => item.id === model);
  const efforts = selected?.efforts ?? [];

  return (
    <form
      className="px-4 pb-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) onSubmit();
      }}
    >
      <div className="mx-auto w-full max-w-3xl rounded-[28px] border bg-background shadow-sm">
        <Textarea
          value={input}
          placeholder="메시지를 입력하세요"
          disabled={disabled}
          rows={1}
          className="max-h-40 min-h-14 resize-none border-0 bg-transparent px-4 pt-4 shadow-none focus-visible:ring-0"
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (!pending && !disabled) onSubmit();
            }
          }}
        />
        <div className="flex items-center justify-between gap-2 px-2 pb-2">
          <div className="flex min-w-0 items-center gap-1">
            <Select
              items={models.map((item) => ({ value: item.id, label: item.label }))}
              value={model}
              onValueChange={(value) => {
                if (typeof value === "string") onModelChange(value);
              }}
            >
              <SelectTrigger
                aria-label="모델"
                className="h-8 max-w-44 rounded-full border-transparent bg-muted px-3 text-xs shadow-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top" align="start">
                {models.map((item) => (
                  <SelectItem key={item.id} value={item.id} disabled={!item.configured}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              items={efforts.map((item) => ({ value: item, label: item }))}
              value={efforts.includes(effort) ? effort : efforts[0]}
              onValueChange={(value) => {
                if (isEffortId(value)) onEffortChange(value);
              }}
            >
              <SelectTrigger
                aria-label="effort"
                className="h-8 rounded-full border-transparent bg-muted px-3 text-xs shadow-none"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top" align="start">
                {efforts.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {pending ? (
            <Button
              type="button"
              size="icon"
              className="rounded-full"
              aria-label="중지"
              onClick={onStop}
            >
              <Square />
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              className="rounded-full"
              aria-label="보내기"
              disabled={disabled || input.trim() === ""}
            >
              <ArrowUp />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
