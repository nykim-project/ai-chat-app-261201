# AGENTS.md

## Operational Commands

패키지 매니저는 `pnpm@12.23.0`만 사용한다. npm, yarn, bun으로 설치하거나 스크립트를 실행하지 않는다.

```bash
pnpm install
pnpm dev
pnpm build
pnpm start
pnpm lint
pnpm dlx shadcn@latest add <component>
```

- 개발 서버: `http://localhost:3000`
- 환경 변수: `.env.local`의 `GEMINI_API_KEY`, `GEMINI_MODEL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`
- `typecheck`, `format`, `test` 스크립트는 없다. 없는 명령을 실행하지 말고, 필요하면 스크립트 추가를 먼저 제안한다.

## Golden Rules

### Immutable

- Next.js App Router 단일 앱이다. Pages Router를 추가하지 않는다.
- LLM(Gemini 및 이후 어댑터)과 MCP 호출은 서버 Route Handler에서만 한다. 클라이언트에서 직접 호출하지 않는다.
- API 키와 시크릿은 `.env.local`에만 둔다. 커밋, 로그, 클라이언트 번들에 넣지 않는다.
- 대화, MCP 서버 목록, 도구 끄기 상태는 Supabase에 저장한다. 스키마 변경은 `supabase/migrations`에 남긴다. Drizzle와 Prisma는 쓰지 않는다.
- UI primitive는 shadcn CLI로 추가한다. 상세 규칙은 [components/AGENTS.md](./components/AGENTS.md).
- `next.config.ts`의 `cacheComponents`, `partialPrefetching`, Turbopack CSS loader 규칙을 임의로 제거하지 않는다.

### Do

- 요구된 MVP 범위만 구현한다. 파일은 500줄 이하로 유지하고, 넘기면 단일 책임 단위로 분리한다.
- 서버 로직은 Route Handler에 둔다. 채팅 스트리밍은 `/api/chat/stream`에서 SSE로 제공하고, `AbortController`로 취소를 지원한다.
- LLM 오류 401, 403, 429, 5xx는 통일된 에러 코드와 메시지로 변환한다. UI에는 재시도 수단을 제공한다.
- 상태 관리는 React state와 로컬 훅으로 시작한다. 전역 스토어는 그것으로 부족할 때만 제안한다.
- 영속 데이터는 Supabase에 둔다. 대화 목록과 메시지 본문, 인스펙터 서버 목록, 도구 끄기 상태를 저장한다. MCP 환경 변수와 헤더 값은 저장하지 않는다.
- 로그에서는 민감 필드를 마스킹한다.

### Don't

- `.env*`를 커밋하지 않는다.
- 클라이언트 컴포넌트에서 Gemini, MCP, 기타 외부 모델 API를 호출하지 않는다.
- Drizzle와 Prisma는 추가하지 않는다.
- `npm`, `yarn`, `bun` 명령을 사용하지 않는다.
- 설치 방법과 디렉터리 설명을 README에 중복 작성하지 않는다.

## Project Context

브라우저에서 모델을 골라 대화하는 앱이다. 모델 호출은 서버가 프록시하고, 대화와 인스펙터 설정은 Supabase에 저장한다.

Tech stack: Next.js 16.4, React 19, TypeScript, Tailwind CSS 4, shadcn/ui `base-nova`, Base UI, Lucide, pnpm, Vercel.

제품 UI 기준:

- 왼쪽: 대화 목록. 제목을 고칠 수 있고, 마지막 질문 일시를 함께 보여 준다.
- 본문: 대화. 사용자 메시지와 응답의 기본 글자 크기는 같다. 어시스턴트 응답은 마크다운으로 렌더링한다. 기간 표시에 쓰는 단일 `~`는 취소줄로 만들지 않는다.
- 입력창 안에 모델, effort, 전송을 둔다. 안내 문구를 나열하지 않는다.

## Standards & References

- 경로 alias는 `@/*`다. shadcn alias의 기준 파일은 `components.json`이다.
- 스타일은 Tailwind 유틸리티와 `app/globals.css`의 CSS 변수만 사용한다. `tailwind.config`를 만들지 않는다.
- 다크 모드는 `.dark` 클래스다. `prefers-color-scheme`로 테마를 분기하지 않는다.
- 커밋 메시지는 Conventional Commits. 제목은 명령형으로 쓰고, 변경 이유만 담는다. 예: `feat: add chat stream route`
- Next.js API가 불확실하면 설치된 `next` 패키지 문서와 공식 문서를 확인하고 추측으로 작성하지 않는다.
- 설치와 실행 설명은 [README.md](./README.md)를 따른다. 이 파일에는 에이전트 규칙만 둔다.

### Maintenance Policy

규칙과 코드가 어긋나면 구현을 임의로 맞추지 말고, 이 파일 또는 해당 하위 `AGENTS.md`의 수정을 제안한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
