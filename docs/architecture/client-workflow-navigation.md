# Client Workflow Navigation

## Overview

The client routes a document through repository, workspace, and status views using document-scoped URLs.

## Navigation contract

- `/documents/repository` opens the repository list.
- `/documents/{documentId}` opens the workspace shell.
- `/documents/{documentId}/status` opens the status view.
- `/documents/{documentId}/classification` opens the classification viewer (CLIENTPKG-008).
- `/documents/{documentId}/extraction` opens the extraction viewer (CLIENTPKG-009).
- `/documents/{documentId}/review` opens the review workspace (CLIENTPKG-010; editing by S-004R).
- `/documents/{documentId}/audit` is reserved for the audit placeholder.

## Rules

- Upload success should return the user to the repository.
- Repository selection should focus the uploaded document when possible.
- Workspace tabs should remain shell-only until the corresponding work package is approved.
