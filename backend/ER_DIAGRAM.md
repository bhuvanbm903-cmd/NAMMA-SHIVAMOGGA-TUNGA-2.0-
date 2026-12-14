# Shivamogga Civic Grievance Platform — Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : owns
    USERS ||--o{ DEVICES : registers
    USERS ||--o{ OFFICER_POSTINGS : holds
    ROLES ||--o{ OFFICER_POSTINGS : defines
    DEPARTMENTS ||--o{ OFFICER_POSTINGS : scopes
    ZONES ||--o{ OFFICER_POSTINGS : scopes
    WARDS ||--o{ OFFICER_POSTINGS : scopes
    ZONES ||--o{ WARDS : contains
    DEPARTMENTS ||--o{ CATEGORIES : groups
    CATEGORIES ||--o{ SLA_POLICIES : governs

    USERS ||--o{ COMPLAINTS : files
    USERS ||--o{ COMPLAINTS : assigned_to
    CATEGORIES ||--o{ COMPLAINTS : classifies
    DEPARTMENTS ||--o{ COMPLAINTS : owns
    ZONES ||--o{ COMPLAINTS : contains
    WARDS ||--o{ COMPLAINTS : located_in

    COMPLAINTS ||--o{ COMPLAINT_MEDIA : attaches
    COMPLAINTS ||--o{ STATUS_HISTORY : logs_immutable
    COMPLAINTS ||--o{ ASSIGNMENTS : tracks
    COMPLAINTS ||--o{ ESCALATIONS : escalates
    COMPLAINTS ||--o{ SUPPORTS : upvoted_by
    COMPLAINTS ||--o{ COMMENTS : discusses
    COMPLAINTS ||--o| FEEDBACK : rated_by

    USERS ||--o{ NOTIFICATIONS : receives
    ZONES ||--o{ ALERTS : targets
    WARDS ||--o{ ALERTS : targets
    DEPARTMENTS ||--o{ ALERTS : issues
```

## Key Database Guarantees
- **Append-Only Tables**: `audit_logs` and `status_history` reject `UPDATE` and `DELETE` via PostgreSQL `BEFORE UPDATE OR DELETE` trigger `prevent_append_only_mutation()`.
- **PostGIS Spatial Indexing**: `wards.boundary` (`MultiPolygon`, SRID `4326`) and `complaints.location` (`Point`, SRID `4326`) use `GIST` indexes.
- **Concurrency-Safe Ticket Numbers**: `next_smg_ticket_number(year)` atomically increments `ticket_sequences` via `INSERT ... ON CONFLICT DO UPDATE RETURNING` to produce `SMG-YYYY-000001`.
- **Transactional Outbox & Idempotency**: `outbox` and `idempotency_keys` sit inside the same PostgreSQL database so state mutations and events commit atomically.
