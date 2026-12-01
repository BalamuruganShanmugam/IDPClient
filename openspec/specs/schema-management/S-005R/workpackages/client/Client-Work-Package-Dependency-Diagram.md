# Client Work Package Dependency Diagram

```mermaid
graph TD
    A[WP-S005R-05 New Schema Dialog] --> B[WP-S005R-07 Schema Designer Enhancements]
    C[WP-S005R-06 Duplicate Dialog] --> B
    D[WP-S005R-07 Schema Designer Enhancements] --> E[WP-S005R-08 Classifier Enhancements]
    D --> F[WP-S005R-09 Mapping Enhancements]
    D --> G[WP-S005R-10 Validation Experience]
    D --> H[WP-S005R-11 Test Assets Management]
    D --> I[WP-S005R-12 Documentation Editor]
    J[WP-S005R-13 Schema Catalog Grid Enhancements] --> A
    J --> C
    J --> K[WP-S005R-14 Enterprise UX Enhancements]
    K --> A
    K --> B
    K --> C
    K --> E
    K --> F
    K --> G
    K --> H
    K --> I

    style A fill:#e1f5fe
    style B fill:#f3e5f5
    style C fill:#e1f5fe
    style D fill:#f3e5f5
    style E fill:#f3e5f5
    style F fill:#f3e5f5
    style G fill:#f3e5f5
    style H fill:#f3e5f5
    style I fill:#f3e5f5
    style J fill:#e8f5e8
    style K fill:#fff3e0

    linkStyle 0 stroke:#4caf50
    linkStyle 1 stroke:#4caf50
    linkStyle 2 stroke:#4caf50
    linkStyle 3 stroke:#4caf50
    linkStyle 4 stroke:#4caf50
    linkStyle 5 stroke:#4caf50
    linkStyle 6 stroke:#4caf50
    linkStyle 7 stroke:#4caf50
    linkStyle 8 stroke:#ff9800
    linkStyle 9 stroke:#ff9800
    linkStyle 10 stroke:#ff9800
    linkStyle 11 stroke:#ff9800
    linkStyle 12 stroke:#ff9800
    linkStyle 13 stroke:#ff9800
    linkStyle 14 stroke:#ff9800
    linkStyle 15 stroke:#ff9800
    linkStyle 16 stroke:#ff9800
    linkStyle 17 stroke:#ff9800
    linkStyle 18 stroke:#ff9800
```

## Legend

- Blue (#e1f5fe): Dialog Components
- Purple (#f3e5f5): Editor Components
- Green (#e8f5e8): Grid Components
- Orange (#fff3e0): UX Components
- Green Arrows: Direct Dependencies
- Orange Arrows: UX Dependencies