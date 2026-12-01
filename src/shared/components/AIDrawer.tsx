import { useState } from 'react';

type AIDrawerProps = {
  open: boolean;
  onClose: () => void;
};

const suggestions = [
  'Failed invoices this week',
  'Why is the queue stuck?',
  'Add a schema for receipts',
];

const messages = [
  { from: 'assistant', text: 'Hi. I can search documents, explain failures, and help with schemas. Responses here are simulated for this build.' },
];

export function AIDrawer({ open, onClose }: AIDrawerProps) {
  const [draft, setDraft] = useState('');

  if (!open) {
    return null;
  }

  return (
    <aside className="drawer" aria-label="Bold AI assistant">
      <header>
        <span className="pill p-ai">AI</span>
        Bold AI
        <span className="sp1" />
        <button type="button" className="ibtn" onClick={onClose} aria-label="Close AI drawer">
          ✕
        </button>
      </header>

      <div className="msgs">
        {messages.map((message, index) => (
          <div key={index} className={`m ${message.from === 'assistant' ? 'a' : 'u'}`}>
            {message.text}
          </div>
        ))}
      </div>

      <footer>
        <div className="chips">
          {suggestions.map((item) => (
            <button key={item} type="button" className="chip" onClick={() => setDraft(item)}>
              {item}
            </button>
          ))}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            setDraft('');
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask anything"
            aria-label="Ask Bold AI"
          />
          <button type="submit" className="primary-button">
            Send
          </button>
        </form>

        <p className="note">Simulated answers for the current build.</p>
      </footer>
    </aside>
  );
}
