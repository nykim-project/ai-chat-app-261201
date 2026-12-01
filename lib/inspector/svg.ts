const SVG_BLOCK = /<svg\b[^>]*>[\s\S]*?<\/svg>/gi;

function looksSvg(value: string) {
  return /^<svg\b/i.test(value) && /<\/svg>\s*$/i.test(value);
}

function decodeBase64Svg(value: string) {
  const compact = value.replace(/\s/g, "");
  if (compact.length < 32 || compact.length % 4 !== 0) return null;
  if (!/^[A-Za-z0-9+/]+=*$/.test(compact)) return null;
  try {
    const decoded = atob(compact).trim();
    return looksSvg(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function normalizeSvg(markup: string) {
  const withNamespace = /\sxmlns=/.test(markup)
    ? markup
    : markup.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return withNamespace
    .replace(/<(script|foreignObject|iframe|object|embed)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "")
    .replace(/\s(?:href|xlink:href)\s*=\s*(['"])\s*javascript:[\s\S]*?\1/gi, "");
}

function collect(value: unknown, found: Set<string>, depth: number) {
  if (depth > 6 || found.size >= 8) return;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (looksSvg(trimmed)) {
      found.add(trimmed);
      return;
    }
    const decoded = decodeBase64Svg(trimmed);
    if (decoded) {
      found.add(decoded);
      return;
    }
    for (const match of trimmed.matchAll(SVG_BLOCK)) found.add(match[0]);
    if (
      (trimmed.startsWith("{") || trimmed.startsWith("[")) &&
      trimmed.includes("<svg") &&
      trimmed.length < 500_000
    ) {
      try {
        collect(JSON.parse(trimmed), found, depth + 1);
      } catch {
        /* 중첩 문자열이 JSON이 아니면 위에서 찾은 조각만 사용한다. */
      }
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collect(item, found, depth + 1);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const entry of Object.values(value)) collect(entry, found, depth + 1);
}

export function svgMarkups(body: string) {
  const found = new Set<string>();
  let parsed: unknown = body;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = body;
  }
  collect(parsed, found, 0);
  return [...found].map(normalizeSvg);
}
