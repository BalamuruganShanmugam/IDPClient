# Repository Navigation Model

## Purpose

Define the navigation rules for the document repository redesign.

## Route Model

- Repository: /documents/repository
- Review: /documents/{documentId}/review

## Navigation Rules

1. The repository shall route users into the review workspace only.
2. Row click shall open the review route.
3. Row double-click shall open the review route.
4. Repository toolbar upload shall navigate to the upload screen.
5. Refresh and export shall not change the route.
6. No repository interaction shall navigate to status, classification, extraction, or viewer routes.

## Why Review-Only Navigation

The repository is an operational inbox. It should direct the user to the next human decision point without exposing intermediate technical surfaces that already have their own dedicated workspaces.

## Guardrails

- keep route construction centralized
- avoid inline string concatenation in page components
- preserve review route compatibility with the existing workbench
- do not add new repository actions that branch into technical lifecycle views

## Acceptance Notes

A valid repository navigation experience only opens the review workspace from a row interaction.