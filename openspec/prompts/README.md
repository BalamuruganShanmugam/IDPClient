# Bold IDP Prompt Library

This folder contains versioned prompt assets for Bold IDP.
Prompts here are treated as OpenSpec project artifacts, not temporary chat instructions.

## Initial structure

- shared/
  - Master-DRS-Generation-Prompt.md
  - Master-Module-Generation-Prompt.md
- scaffold/
  - Generate-Project-Scaffold.md
- poc/
  - Generate-Authentication-POC.md
  - Generate-Dashboard-POC.md
  - Generate-Upload-POC.md
  - Generate-Processing-Status-POC.md
  - Generate-OCR-Viewer-POC.md
  - Generate-Extraction-Viewer-POC.md
- phase0/
  - Generate-Authentication-Module.md
  - Generate-SSO-Module.md
  - Generate-RBAC-Module.md

## Usage rules

- Use approved BRD, HLR, Harness, and OpenSpec docs as the source of truth.
- Do not invent scope beyond the current phase.
- Keep prompts versioned alongside the product specification.
- Update prompts when requirements, architecture, or delivery rules change.
