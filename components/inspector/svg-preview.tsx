export function SvgPreview({ markup }: { markup: string }) {
  return (
    <div
      className="flex min-h-28 items-center justify-center overflow-auto rounded-lg border bg-white p-3 [&_svg]:h-auto [&_svg]:max-h-80 [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
