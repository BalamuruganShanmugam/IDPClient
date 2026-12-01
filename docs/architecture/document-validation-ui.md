# Document Validation UI

## Purpose

Define the validation presentation and editing model for the follow-on editing work package (WP-010 is read-only).

## Validation Model

The UI shall present each field with:
- current value
- original extracted value
- validation status
- confidence
- rule hints
- page context when available

## Validation States

- Valid
- Warning
- Error
- Missing

## UI Behavior

- values should be editable inline or in an editor panel
- validation feedback should appear near the field being edited
- blocking errors should be highlighted clearly
- warnings should be visible without preventing draft save
- missing values should be easy to spot

## Rule Types

### Required
Field must contain a value.

### Length
Field value must not exceed configured length.

### Pattern
Field value must match the configured expression.

### Format
Field value must conform to a document-specific format such as date, number, currency, or identifier.

### Confidence
Low confidence should surface a warning and prompt human review.

## Submission Rules

- draft save may include warnings
- approval must be blocked by errors
- rejection must include a reason

## Accessibility

- validation text must be associated with the corresponding field control
- color cannot be the only validation cue
- keyboard users must be able to navigate validation summaries and field editors

## Future Compatibility

The validation UI should support rule expansion without changing the workspace route or primary field layout.