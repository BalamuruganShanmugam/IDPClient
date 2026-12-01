# Schema Management Architecture

This feature area is design-first, contract-driven, mock-backed, and API-ready.

## Extension Points

- Manifest tree: workspace navigation is built from manifest metadata and can reserve additional nodes without changing the shell.
- API layer: all schema-management transport remains behind the shared API module boundary.
- Formatter layer: display formatting stays centralized; feature-specific formatting pipelines are not introduced.
- Version history: a reserved tab slot exists for future history experiences.
- Dashboard fields: package source, version, status, updated date, and ownership metadata remain preserved in models.

## Capability Framework

Schema-management exposes a single capability evaluation point for reserved future experiences. When a capability is unavailable, the UI shows a clearly labeled not-yet-available notice instead of inventing behavior.

## Future Compatibility Rules

- Do not add new runtime behavior here.
- Do not add feature-specific API clients.
- Do not add duplicate formatters.
- Do not remove or repurpose preserved package metadata fields.
- New experiences must attach to the reserved extension points instead of changing navigation or layout.
