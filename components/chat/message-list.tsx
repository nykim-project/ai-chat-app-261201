"use client";

import { isToolUIPart, type UIMessage } from "ai";
import { useEffect, useRef } from "react";

import { AssistantMarkdown } from "@/components/chat/assistant-markdown";
import { ToolCard } from "@/components/chat/tool-card";
import { SvgPreview } from "@/components/inspector/svg-preview";
import { svgMarkups } from "@/lib/inspector/svg";
import { messageText } from "@/lib/chat/text";

const blockedImage = /\[Image blocked:\s*[\s\S]*?\]/;

function assistantText(text: string) {
  const images = svgMarkups(text);
  let prose = text;
  for (const markup of images) prose = prose.replace(markup, "");
  prose = prose.replace(/```[a-z]*\s*```/gi, "").replace(new RegExp(blockedImage.source, "g"), "").trim();
  const blocked = images.length === 0 && blockedImage.test(text.trim());
  return {
    images,
    prose: prose || (blocked ? "이미지를 만들지 못했습니다." : ""),
  };
}

function hasVisiblePart(message: UIMessage) {
  return message.parts.some(
    (part) =>
      (part.type === "text" && part.text !== "") ||
      (part.type === "file" && part.mediaType.startsWith("image")) ||
      isToolUIPart(part),
  );
}

export function MessageList({
  messages,
  pending,
}: {
  messages: UIMessage[];
  pending: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastMessage = messages.at(-1);
  const lastText = lastMessage ? messageText(lastMessage) : "";
  const showPending =
    pending &&
    (!lastMessage || lastMessage.role === "user" || (lastText === "" && !hasVisiblePart(lastMessage)));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, pending, lastText]);

  return (
    <div ref={containerRef} className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8">
        {messages.length === 0 && !pending ? (
          <p className="m-auto text-lg text-muted-foreground">무엇을 도와드릴까요?</p>
        ) : (
          <div className="mt-auto flex flex-col gap-6">
            {messages.map((message, index) => {
              const text = messageText(message);
              const isUser = message.role === "user";
              const streaming = pending && !isUser && index === messages.length - 1;
              if (!isUser && !hasVisiblePart(message) && pending) return null;

              if (isUser) {
                return (
                  <div key={message.id} className="flex justify-end">
                    <p className="max-w-[min(32rem,85%)] rounded-3xl bg-secondary px-4 py-2.5 text-base leading-7 whitespace-pre-wrap">
                      {text}
                    </p>
                  </div>
                );
              }

              return (
                <div key={message.id} className="flex min-w-0 flex-col gap-3">
                  {message.parts.map((part, partIndex) => {
                    if (part.type === "file" && part.mediaType.startsWith("image")) {
                      return (
                        // 모델이 만든 이미지는 data URL이라 next/image로 최적화하지 않는다.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`${message.id}-file-${partIndex}`}
                          src={part.url}
                          alt="생성된 이미지"
                          className="h-auto max-h-80 w-auto max-w-full self-start rounded-xl border bg-white object-contain"
                        />
                      );
                    }
                    if (part.type === "text") {
                      if (!part.text) return null;
                      const visual = assistantText(part.text);
                      return (
                        <div key={`${message.id}-text-${partIndex}`} className="flex flex-col gap-3">
                          {visual.images.map((markup, imageIndex) => (
                            <SvgPreview key={`${message.id}-svg-${imageIndex}`} markup={markup} />
                          ))}
                          {visual.prose ? (
                            <AssistantMarkdown
                              text={visual.prose}
                              streaming={streaming && partIndex === message.parts.length - 1}
                            />
                          ) : null}
                        </div>
                      );
                    }
                    if (isToolUIPart(part)) {
                      return <ToolCard key={part.toolCallId} part={part} />;
                    }
                    return null;
                  })}
                </div>
              );
            })}
            {showPending ? (
              <div className="flex gap-1 py-2" aria-label="응답 생성 중">
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.2s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.1s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

