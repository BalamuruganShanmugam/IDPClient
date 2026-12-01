# Reviewer Experience

## Purpose

Describe the reviewer journey. Editing, approval and rejection described here are delivered by the follow-on editing work package, not the read-only WP-010.

## Experience Summary

The reviewer should be able to open a document, understand why it requires attention, inspect extracted data, make corrections, and complete a workflow decision without leaving the workspace.

## Core Tasks

1. review extracted values
2. correct incorrect fields
3. validate the current draft
4. save progress as a draft
5. approve the document
6. reject the document with a reason

## Information Hierarchy

### Primary
- document name
- current lifecycle stage
- validation status
- editable field values

### Secondary
- confidence levels
- original extracted values
- notes and audit details
- submission history

### Tertiary
- system metadata
- workflow support details
- technical identifiers

## Decision Guidance

- good confidence does not replace required validation
- blocking validation errors should be obvious
- warnings should remain visible but not block drafting
- rejection should be an explicit and documented choice

## Failure Handling

- API failures should preserve draft state where possible
- validation errors should remain visible after submit attempts
- network or authorization errors should be described in plain language

## Workflow Expectations

The reviewer experience must make the next action obvious:
- save draft when work is incomplete
- approve when the document is ready
- reject when the document cannot be corrected in place

## Continuity

The reviewer experience should align with the extraction viewer so that field context, document identity, and audit trace can be reused across work packages.