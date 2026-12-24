import { Writing } from './LoadingScreen.js';
import { Card } from './Card.js';
import { useEffect, useState } from 'react';
import { PERMISSIONS } from '@erp/shared';
import { ApiClientError, apiFetch } from '../lib/api.js';
import { AppShell } from './AppShell.js';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; email: string; fullName: string } | null;
}

function AuditLogsInner() {
  const [events, setEvents] = useState<AuditRow[]>([]);
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = async (nextPage = page, action = actionFilter) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: '25',
      });
      if (action.trim()) params.set('action', action.trim());
      const res = await apiFetch<AuditRow[]>(`/audit-logs?${params.toString()}`);
      setEvents(res.data);
      setTotalPages(res.meta?.totalPages ?? 1);
      setPage(res.meta?.page ?? nextPage);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLogs(1, '');
  }, []);

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ❌ {error}
        </div>
      )}

      <Card className="rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-line bg-canvas/50">
          <search>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadLogs(1, actionFilter);
              }}
              className="flex flex-wrap gap-2"
            >
              <label htmlFor="audit-action-filter" className="visually-hidden">
                Filter by action
              </label>
              <input
                id="audit-action-filter"
                type="search"
                placeholder="Filter by action (e.g. AUTH_LOGIN, USER_CREATED)..."
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="min-h-11 flex-1 min-w-56 rounded-xl border border-line-strong/50 bg-surface px-3.5 py-2 text-sm text-ink"
              />
              <button
                type="submit"
                className="min-h-11 px-4 py-2 rounded-xl border border-line-strong/50 bg-surface text-sm font-medium text-ink hover:bg-canvas transition-colors"
              >
                Filter
              </button>
            </form>
          </search>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="visually-hidden">System activity and audit log</caption>
            <thead className="bg-soft border-b border-line text-xs uppercase text-ink">
              <tr>
                <th scope="col" className="px-4 py-3">Timestamp</th>
                <th scope="col" className="px-4 py-3">Actor</th>
                <th scope="col" className="px-4 py-3">Action</th>
                <th scope="col" className="px-4 py-3">Entity</th>
                <th scope="col" className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted"><Writing label="Loading activity log" /></td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No audit events found.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-muted">
                      {new Date(ev.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </td>
                    <td className="px-4 py-3 text-ink">
                      {ev.actor ? `${ev.actor.fullName} (${ev.actor.email})` : 'System / Unauthenticated'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md bg-soft-strong text-xs font-mono font-semibold text-ink">
                        {ev.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-muted">
                      {ev.entityType}:{ev.entityId.slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-muted max-w-xs truncate">
                      {ev.metadata ? JSON.stringify(ev.metadata) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-line bg-canvas/40 flex items-center justify-between text-xs text-muted">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void loadLogs(page - 1, actionFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void loadLogs(page + 1, actionFilter)}
              className="min-h-9 px-3 py-1 rounded-lg border border-line-strong/50 bg-surface text-ink hover:bg-canvas disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}

export function AuditLogsPanel() {
  return (
    <AppShell pageTitle="Audit Logs" activePath="/audit-logs" requiredPermission={PERMISSIONS.AUDIT_VIEW}>
      {() => <AuditLogsInner />}
    </AppShell>
  );
}
