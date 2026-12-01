# Components

## Module Context

shadcn/ui가 복사한 UI primitive와 그 위에 얹는 앱 컴포넌트의 영역이다. 테마 토큰은 `app/globals.css`에 있고, 레지스트리 설정은 루트 `components.json`에 있다.

## Tech Stack & Constraints

- shadcn/ui `base-nova`, `baseColor: neutral`, `cssVariables: true`, `rtl: false`
- primitive는 `@base-ui/react`만 사용한다. `@radix-ui/*`를 추가하지 않는다.
- variant는 `class-variance-authority`를 사용한다.
- 클래스 병합은 `cn` 패키지를 사용한다. `lib/utils.ts`는 이 패키지를 재수출한다.
- 아이콘은 `lucide-react`만 사용한다.
- Tailwind CSS 4다. `tailwind.config.*`를 만들지 않는다.

## Implementation Patterns

- 레지스트리 컴포넌트 추가: `pnpm dlx shadcn@latest add <component>`
- 생성된 primitive는 `components/ui/<name>.tsx`에 둔다. 앱 전용 조합 컴포넌트는 `components/ui` 밖에 둔다.
- 생성된 파일의 import 스타일을 유지한다. `cn`은 `"cn"`에서, primitive는 `@base-ui/react/<name>`에서 가져온다.
- 색, 반경, sidebar, chart 토큰은 `app/globals.css`의 CSS 변수를 수정한다. 컴포넌트에 팔레트 값을 하드코딩하지 않는다.
- `--font-sans`는 `--font-geist-sans`를 가리킨다. 폰트 변수를 바꿀 때 `app/layout.tsx`의 `next/font` 설정과 함께 수정한다.
- `components.json`의 alias를 바꾼 경우 기존 import를 함께 고친다.

## Testing Strategy

컴포넌트 전용 테스트 스크립트는 없다. 변경 후 루트에서 `pnpm lint`를 실행하고, `pnpm dev`로 해당 컴포넌트의 상태(default, disabled, dark)를 확인한다.

## Local Golden Rules

### Do

- 새 primitive는 CLI로 추가한 뒤, 필요한 최소 범위만 수정한다.
- 접근 가능한 Base UI primitive의 동작을 유지한다. 키보드 동작과 `disabled`를 스타일로만 대체하지 않는다.

### Don't

- `components/ui` 파일을 다른 라이브러리 구현으로 교체하지 않는다.
- CLI가 만든 `data-slot`과 variant 계약을 제거하지 않는다.
- 이 디렉터리에 데이터 fetch, 라우팅, LLM 호출을 넣지 않는다.
