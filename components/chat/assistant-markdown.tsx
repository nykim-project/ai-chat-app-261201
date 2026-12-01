"use client";

import { cjk } from "@streamdown/cjk";
import { code } from "@streamdown/code";
import { createMathPlugin } from "@streamdown/math";
import { Streamdown } from "streamdown";

import { presentMath } from "@/lib/chat/markdown";

import "katex/dist/katex.min.css";
import "streamdown/styles.css";

const math = createMathPlugin({ singleDollarTextMath: true });
const plugins = { code, cjk, math };

export function AssistantMarkdown({
  text,
  streaming,
}: {
  text: string;
  streaming: boolean;
}) {
  return (
    <Streamdown
      className="chat-markdown"
      plugins={plugins}
      mode={streaming ? "streaming" : "static"}
      isAnimating={streaming}
    >
      {presentMath(text)}
    </Streamdown>
  );
}
