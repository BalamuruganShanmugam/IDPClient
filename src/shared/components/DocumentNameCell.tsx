// Document name for grid cells: one line, truncated with an ellipsis, and the
// full name available on hover (title) and to assistive technology (the whole name stays in the DOM).

export function DocumentNameCell({ name, fallback = 'Untitled document' }: { name?: string | null; fallback?: string }) {
  const full = (name ?? '').trim();
  if (!full) return <span className="document-name document-name--empty">{fallback}</span>;
  // One text node holding the complete name: copy, find-in-page, screen readers and text queries see it unbroken.
  // CSS ends it with an ellipsis; the full name is also in the title (hover).
  return (
    <span className="document-name" title={full}>
      <span className="document-name__base">{full}</span>
    </span>
  );
}
