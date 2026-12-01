// README / documentation editor. The server may send documentation as markdown text or as sections
// (businessDescription, schemaDescription, ...). Both shapes are edited in the shape they were loaded in.
const SECTION_LABELS: Record<string, string> = {
  businessDescription: 'Business Description', schemaDescription: 'Schema Description', fieldNotes: 'Field Notes',
  versionNotes: 'Version Notes', erpNotes: 'ERP Notes', migrationNotes: 'Migration Notes', knownIssues: 'Known Issues',
};

/** Tiny, safe markdown preview: React text nodes only (no HTML injection). Headings, bullets and paragraphs. */
function MarkdownPreview({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  if (blocks.length === 0) return <p className="note">Nothing to preview.</p>;
  return (
    <div aria-label="Markdown preview" className="schema-editor__markdown">
      {blocks.map((block, index) => {
        const heading = /^(#{1,6})\s+(.*)$/.exec(block);
        if (heading) return <h3 key={index}>{heading[2]}</h3>;
        const lines = block.split('\n');
        if (lines.every((line) => /^\s*[-*]\s+/.test(line))) return <ul key={index}>{lines.map((line, i) => <li key={i}>{line.replace(/^\s*[-*]\s+/, '')}</li>)}</ul>;
        return <p key={index}>{block}</p>;
      })}
    </div>
  );
}

export function DocumentationPanel({ content, editable, onChange }: { content: unknown; editable: boolean; onChange: (next: unknown) => void }) {
  if (typeof content === 'string') {
    return (
      <div className="schema-editor__documentation" style={{ display: 'grid', gap: 16 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>Markdown</span>
          <textarea aria-label="Documentation markdown" className="mono schema-editor__json" style={{ minHeight: 200 }} readOnly={!editable} value={content} onChange={(event) => onChange(event.target.value)} />
        </label>
        <section aria-label="Documentation preview"><h3>Preview</h3><MarkdownPreview text={content} /></section>
      </div>
    );
  }
  const doc = (content && typeof content === 'object' ? content : {}) as Record<string, unknown>;
  const keys = Object.keys(SECTION_LABELS).filter((key) => key in doc || ['businessDescription', 'schemaDescription', 'fieldNotes', 'versionNotes', 'erpNotes'].includes(key));
  return (
    <div className="schema-editor__documentation" style={{ display: 'grid', gap: 16 }}>
      {keys.map((key) => (
        <label key={key} style={{ display: 'grid', gap: 6 }}>
          <span>{SECTION_LABELS[key]}</span>
          <textarea aria-label={SECTION_LABELS[key]} style={{ minHeight: 80, width: '100%' }} readOnly={!editable} value={typeof doc[key] === 'string' ? (doc[key] as string) : ''} onChange={(event) => onChange({ ...doc, [key]: event.target.value })} />
        </label>
      ))}
    </div>
  );
}
