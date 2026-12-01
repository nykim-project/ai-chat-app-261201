export function protectRangeTildes(text: string) {
  return text.replace(/~~|~/g, (token) => (token === "~~" ? "~~" : "\\~"));
}

function promoteLatexDelimiters(text: string) {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, body: string) => `$$${body.trim()}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, body: string) => `$${body.trim()}$`);
}

function wrapProseMath(text: string) {
  const promoted = promoteLatexDelimiters(text);
  return promoted.replace(/\(([^()\n]*\\[a-zA-Z]+[^()\n]*)\)/g, (full, inner: string) => {
    if (inner.includes("$")) return full;
    return `($${inner.trim()}$)`;
  });
}

export function presentMath(text: string) {
  const wrapped = text
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((part, index) => (index % 2 === 1 ? part : wrapProseMath(part)))
    .join("");
  return protectRangeTildes(wrapped);
}
