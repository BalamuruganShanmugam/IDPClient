import { useState } from 'react';
import { parseKeywords } from '../schemaFieldModel';

/**
 * Keywords of a schema field: the labels the extractor may find on the document for this field (for example "Invoice No" for InvoiceNumber).
 * Added keywords are listed above the input; each has a remove button. Saved as the field's hints.
 */
export function KeywordsInput({ label, keywords, onChange }: { label: string; keywords: string[]; onChange: (keywords: string[]) => void }) {
  const [text, setText] = useState('');

  function add() {
    const next = parseKeywords([...keywords, text]);
    setText('');
    if (next.length !== keywords.length) onChange(next);
  }

  return (
    <div className="keywords-input" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {keywords.length > 0 && (
        <ul aria-label={`Field Aliases for ${label}`} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, listStyle: 'none', margin: 0, padding: 0 }}>
          {keywords.map((keyword) => (
            <li key={keyword} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#eef2ff', borderRadius: 12, padding: '2px 8px' }}>
              <span>{keyword}</span>
              <button type="button" aria-label={`Remove alias ${keyword} from ${label}`} onClick={() => onChange(keywords.filter((k) => k !== keyword))} style={{ border: 0, background: 'none', cursor: 'pointer' }}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          aria-label={`Field alias for ${label}`}
          placeholder="Enter alias..."
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); add(); } }}
        />
        <button type="button" aria-label={`Add alias to ${label}`} onClick={add}>Add</button>
      </div>
    </div>
  );
}
