/** Renders **bold** segments as <b>. Keeps sample copy readable in data files. */
export function RichText({ text, boldClass = "font-semibold text-foreground" }: { text: string; boldClass?: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") ? (
          <b key={i} className={boldClass}>{p.slice(2, -2)}</b>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  )
}
