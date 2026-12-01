import { CONFIDENCE_NOT_AVAILABLE, MISSING_TEXT, confidenceAriaLabel, formatConfidence } from './metadataFormatter';

type MetadataTextProps = {
  /** Text already produced by the metadata formatter. */
  value: string;
  /** Spoken in place of the dash when the value is missing, e.g. "Schema not available". */
  missingLabel: string;
};

/** Shows formatted metadata. A missing-value dash is hidden from assistive technology and replaced by a readable label. */
export function MetadataText({ value, missingLabel }: MetadataTextProps) {
  if (value !== MISSING_TEXT) return <span>{value}</span>;
  return (
    <span>
      <span aria-hidden="true">{MISSING_TEXT}</span>
      <span className="sr-only">{missingLabel}</span>
    </span>
  );
}

/** Shows a server confidence (0.0 to 1.0) as a percent, with a spoken label. */
export function ConfidenceText({ value }: { value: number | null | undefined }) {
  const text = formatConfidence(value);
  return <span aria-label={confidenceAriaLabel(value)} title={text === CONFIDENCE_NOT_AVAILABLE ? undefined : text}>{text}</span>;
}
