# Field Confidence Strategy

## Purpose

Define how WP-009 classifies extraction confidence values for presentation and triage.

## Confidence Rules

| Bucket | Range | Visual Tone | Meaning |
| --- | --- | --- | --- |
| High | greater than or equal to 90 | Green | Strong extraction certainty |
| Medium | 75 to 89 | Orange | Review recommended |
| Low | less than 75 | Red | Requires attention |

## Overall Confidence

Overall confidence is displayed as a document-level summary provided by the server.

The client may use it to:
- present a progress-style visualization
- display a badge tone
- support quick triage by reviewers

## Field Confidence

Each extracted field should be rendered with:
- a numeric percentage
- a confidence bucket badge or tone
- optional emphasis for low-confidence rows

## Derived Metrics

The client may derive the following from the field set:
- total fields
- high-confidence fields
- medium-confidence fields
- low-confidence fields

These values are presentation metrics only and must not be stored as canonical data.

## Accessibility Considerations

Confidence indicators must not rely on color alone.

The viewer should also convey confidence through:
- numeric percentages
- visible labels
- accessible text for assistive technologies

## Future Extensions

WP-010 may use the confidence strategy to:
- pre-select low-confidence fields for review
- prioritize validation tasks
- generate reviewer hints
- drive conditional workflow routing

Any future automation must remain server controlled.