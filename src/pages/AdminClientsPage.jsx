import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  createClient,
  deleteClient,
  fetchClients,
  renewClient,
  updateClient,
} from '../api';
import { extractErrorMessage } from '../api/client';
import ClientModal from '../components/ClientModal';
import ConfirmModal from '../components/ConfirmModal';
import RenewClientModal from '../components/RenewClientModal';
import {
  CalendarIcon,
  CloseIcon,
  EditIcon,
  ExternalLinkIcon,
  PlusIcon,
  // RefreshIcon,
  SearchIcon,
  TrashIcon,
} from '../components/Icons';
import {
  formatDateRange,
  formatDisplayDate,
  getDaysUntilDate,
  getTodayStr,
} from '../utils/dateUtils';

function getProgressPercent(posted, target) {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((posted / target) * 100));
}

export default function AdminClientsPage() {
  const { onNotify } = useOutletContext();
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [renewingClient, setRenewingClient] = useState(null);
  const [deletingClientTarget, setDeletingClientTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const todayStr = getTodayStr();

  const loadClients = useCallback(async (query = '') => {
    try {
      const data = await fetchClients(query);
      setClients(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load clients.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadClients(search);
    }, search ? 220 : 0);
    return () => clearTimeout(timer);
  }, [search, loadClients]);

  async function handleCreateClient(payload) {
    const created = await createClient(payload);
    setClients((prev) => [created, ...prev]);
    setShowAddModal(false);
    onNotify?.(`Added "${created.name}"`, 'success');
  }

  async function handleUpdateClient(payload) {
    const updated = await updateClient(editingClient.id, payload);
    setClients((prev) =>
      prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
    );
    setEditingClient(null);
    onNotify?.(`Updated "${updated.name}"`, 'success');
  }

  async function handleRenewClient(payload) {
    const updated = await renewClient(renewingClient.id, payload);
    setClients((prev) =>
      prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
    );
    setRenewingClient(null);
    onNotify?.(`Renewed until ${formatDisplayDate(updated.endDate)}`, 'success');
  }

  async function handleConfirmDelete() {
    if (!deletingClientTarget) return;
    setDeleting(true);
    try {
      await deleteClient(deletingClientTarget.id);
      setClients((prev) =>
        prev.filter((c) => c.id !== deletingClientTarget.id)
      );
      onNotify?.(`Deleted "${deletingClientTarget.name}"`, 'success');
      setDeletingClientTarget(null);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete client.'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-clients-toolbar">
        <div className="search-wrap admin-search-wrap">
          <span className="search-icon">
            <SearchIcon size={15} />
          </span>
          <input
            type="text"
            className="search-input"
            placeholder="Search clients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setShowAddModal(true)}
        >
          <PlusIcon size={15} />
          Add Client
        </button>
      </div>

      {error && (
        <div className="banner-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="banner-error-close"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <CloseIcon size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <span>Loading clients...</span>
        </div>
      ) : clients.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <CalendarIcon size={22} />
          </div>
          <h2>{search ? 'No matching clients' : 'No clients yet'}</h2>
          <p>
            {search
              ? `No clients matched "${search}".`
              : 'Click "+ Add Client" to add your first client and schedule their content.'}
          </p>
          {!search && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowAddModal(true)}
            >
              <PlusIcon size={15} />
              Add Client
            </button>
          )}
        </div>
      ) : (
        <div className="admin-clients-grid">
          {clients.map((client) => {
            const daysLeft = getDaysUntilDate(client.endDate, todayStr);
            const reelsPct = getProgressPercent(
              client.reelsPosted,
              client.reelsTarget
            );
            const postsPct = getProgressPercent(
              client.postsPosted,
              client.postsTarget
            );

            return (
              <article key={client.id} className="admin-client-card">
                <div className="client-card-head">
                  <div>
                    <h2 className="client-card-name">{client.name}</h2>
                    <div className="client-card-dates" style={{ marginTop: 4 }}>
                      <CalendarIcon size={13} />
                      <span>
                        {formatDateRange(client.startDate, client.endDate)}
                      </span>
                      {daysLeft !== null && daysLeft < 0 && (
                        <span className="plan-status-badge expired">Ended</span>
                      )}
                      {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                        <span className="plan-status-badge ending-soon">
                          {daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
                        </span>
                      )}
                    </div>
                    {client.email && (
                      <div className="admin-client-login-meta">
                        <span
                          className={`portal-status-dot ${client.hasPortalLogin ? 'active' : ''}`}
                        />
                        <span>{client.email}</span>
                      </div>
                    )}
                  </div>
                  <span className="client-type-badge">
                    {client.businessType}
                  </span>
                </div>

                <div className="client-metrics">
                  <div className="metric-box type-REEL">
                    <div className="metric-top">
                      <span className="metric-label">Reels</span>
                      <span className="metric-val">
                        {client.reelsPosted} / {client.reelsTarget}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill reel"
                        style={{ width: `${reelsPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="metric-box type-POST">
                    <div className="metric-top">
                      <span className="metric-label">Posts</span>
                      <span className="metric-val">
                        {client.postsPosted} / {client.postsTarget}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill post"
                        style={{ width: `${postsPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="admin-client-actions">
                  <Link
                    to={`/socialhubamsadmin/clients/${client.id}`}
                    className="btn btn-secondary admin-client-open-btn"
                  >
                    <ExternalLinkIcon size={13} />
                    Open Schedule
                  </Link>

                  <div className="admin-client-icon-btns">
                    {/* Renew button temporarily hidden
                    <button
                      type="button"
                      className="btn-icon"
                      title="Renew client"
                      aria-label={`Renew ${client.name}`}
                      onClick={() => setRenewingClient(client)}
                    >
                      <RefreshIcon size={14} />
                    </button>
                    */}
                    <button
                      type="button"
                      className="btn-icon task-action-edit"
                      title="Edit client"
                      aria-label={`Edit ${client.name}`}
                      onClick={() => setEditingClient(client)}
                    >
                      <EditIcon size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon task-action-delete"
                      title="Delete client"
                      aria-label={`Delete ${client.name}`}
                      onClick={() => setDeletingClientTarget(client)}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showAddModal && (
        <ClientModal
          onSave={handleCreateClient}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {editingClient && (
        <ClientModal
          initialClient={editingClient}
          onSave={handleUpdateClient}
          onClose={() => setEditingClient(null)}
        />
      )}

      {renewingClient && (
        <RenewClientModal
          client={renewingClient}
          onRenew={handleRenewClient}
          onClose={() => setRenewingClient(null)}
        />
      )}

      {deletingClientTarget && (
        <ConfirmModal
          title="Delete Client"
          message={`Delete "${deletingClientTarget.name}" and all its tasks/campaigns? This cannot be undone.`}
          confirmLabel="Delete Client"
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingClientTarget(null)}
        />
      )}
    </div>
  );
}
