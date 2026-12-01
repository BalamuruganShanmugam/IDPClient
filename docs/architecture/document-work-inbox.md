# Document Work Inbox Design

## Purpose

Define the redesigned repository inbox for WP-006.

## Workspace Goals

- present the repository as a work queue rather than a technical workflow map
- surface business status, confidence, and review readiness at a glance
- support fast search and filtering
- keep document actions limited to upload, refresh, export, and review entry
- remain accessible and responsive across desktop and tablet layouts

## Layout

The inbox uses a stacked enterprise layout:
- repository header and toolbar
- summary cards
- quick status filters
- Syncfusion grid content surface
- pagination and empty states

## Component Guidance

Use Syncfusion EJ2 components where they provide enterprise behavior:
- Grid for the repository list
- Buttons for quick filters and toolbar actions
- Progress or status indicators for confidence and status
- Cards for repository summary metrics

## Interaction Rules

- row click opens the review workspace
- row double-click also opens the review workspace
- repository rows shall not expose status, classification, extraction, or viewer actions
- quick filters shall be limited to business statuses
- search shall be available from the toolbar and should update the grid view without changing the repository route
- refresh shall reload the dataset from the server
- export shall operate on the current repository view

## Responsive Behavior

### Desktop
Full-width grid with summary cards and compact toolbar actions

### Tablet
Stacked toolbar and filters with horizontally scrollable grid content

### Mobile
Toolbar, quick filters, and status cards stack vertically; grid content remains accessible through horizontal scrolling

## Accessibility Requirements

- keyboard navigation for search, filters, and grid rows
- visible focus states for all actionable controls
- screen reader labels for summary metrics and business statuses
- row activation must be discoverable and predictable

## Extension Points

The inbox should remain compatible with future workload prioritization, custom sorting rules, and escalated review queues.