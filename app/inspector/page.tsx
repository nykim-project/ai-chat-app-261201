import type { Metadata } from "next";

import { InspectorScreen } from "@/components/inspector/inspector-screen";

export const metadata: Metadata = {
  title: "MCP Inspector",
  description: "MCP 서버의 도구, 리소스, 프롬프트를 살펴봅니다.",
};

export default function InspectorPage() {
  return <InspectorScreen />;
}
