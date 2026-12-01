export function SvgPreview({ markup }: { markup: string }) {
  return (
    <div
      className="flex w-fit max-w-full items-center justify-center self-start overflow-auto rounded-lg border bg-white p-3 [&_svg]:h-auto [&_svg]:max-h-80 [&_svg]:w-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
