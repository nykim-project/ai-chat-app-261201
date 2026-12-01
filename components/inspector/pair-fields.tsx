"use client";

import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { KeyValue } from "@/lib/inspector/types";

export function PairFields({
  label,
  pairs,
  onChange,
}: {
  label: string;
  pairs: KeyValue[];
  onChange: (pairs: KeyValue[]) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${label} 추가`}
          onClick={() =>
            onChange([...pairs, { id: crypto.randomUUID(), key: "", value: "" }])
          }
        >
          추가
        </Button>
      </div>
      {pairs.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {pairs.map((pair) => (
            <li key={pair.id} className="flex items-center gap-1.5">
              <Input
                aria-label={`${label} 이름`}
                value={pair.key}
                autoComplete="off"
                spellCheck={false}
                placeholder="키"
                onChange={(event) =>
                  onChange(
                    pairs.map((item) =>
                      item.id === pair.id ? { ...item, key: event.target.value } : item,
                    ),
                  )
                }
              />
              <Input
                aria-label={`${label} 값`}
                value={pair.value}
                autoComplete="off"
                spellCheck={false}
                placeholder="값"
                onChange={(event) =>
                  onChange(
                    pairs.map((item) =>
                      item.id === pair.id ? { ...item, value: event.target.value } : item,
                    ),
                  )
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`${label} 삭제`}
                onClick={() => onChange(pairs.filter((item) => item.id !== pair.id))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
