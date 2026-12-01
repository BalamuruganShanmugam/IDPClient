import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AUDIT_CATEGORIES, listAuditEvents, userAdminKeys } from './userAdmin.service';
import { formatWhen } from './UsersPanel';
import { errorText } from '@/services/apiClient';

const PAGE_SIZE = 50;

/** Admin > Audit: who changed users, roles, schemas and who signed in (newest first). */
export function AuditPanel() {
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const audit = useQuery({
    queryKey: userAdminKeys.audit(category, page),
    queryFn: () => listAuditEvents(category, page, PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
  const total = audit.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <div className="bar" style={{ marginBottom: 8 }}>
        <label>
          Category{' '}
          <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} aria-label="Category">
            <option value="">All</option>
            {AUDIT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <button type="button" className="btn sm" onClick={() => { void audit.refetch(); }}>Refresh</button>
      </div>

      {audit.isLoading ? <p className="note">Loading audit log...</p> : null}
      {audit.isError ? <p className="error-text" role="alert">{errorText(audit.error, 'The audit log could not be loaded.')}</p> : null}

      {audit.data ? (
        <>
          <div className="tw">
            <table>
              <thead>
                <tr><th>When</th><th>Category</th><th>Action</th><th>By</th><th>Target</th><th>Details</th></tr>
              </thead>
              <tbody>
                {audit.data.items.length === 0 ? (
                  <tr><td colSpan={6} className="muted">No events yet.</td></tr>
                ) : audit.data.items.map((event) => (
                  <tr key={event.id}>
                    <td>{formatWhen(event.occurredOn)}</td>
                    <td>{event.category}</td>
                    <td>{event.action}</td>
                    <td>{event.actorName}</td>
                    <td>{event.targetName || '—'}</td>
                    <td>{event.details ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bar" style={{ justifyContent: 'space-between', marginTop: 8 }}>
            <span className="note">{total} event{total === 1 ? '' : 's'}</span>
            <span>
              <button type="button" className="btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>{' '}
              <span className="note">Page {page} of {pages}</span>{' '}
              <button type="button" className="btn sm" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </span>
          </div>
        </>
      ) : null}
    </>
  );
}
