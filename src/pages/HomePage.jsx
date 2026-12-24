import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createClient, fetchClients, renewClient } from '../api';
import { extractErrorMessage } from '../api/client';
import ClientModal from '../components/ClientModal';
import RenewClientModal from '../components/RenewClientModal';
import {
  CalendarIcon,
  CloseIcon,
  PlusIcon,
  // RefreshIcon,
  SearchIcon,
} from '../components/Icons';
import { getEventCardHeading } from '../utils/constants';
import {
  formatDayDateShort,
  formatDisplayDate,
  formatShortWeekdayRange,
  getDaysUntilDate,
  getTodayStr,
} from '../utils/dateUtils';

function getProgressPercent(posted, target) {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((posted / target) * 100));
}

export default function HomePage({ onNotify }) {
  const navigate = useNavigate();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [renewTargetClient, setRenewTargetClient] = useState(null);
  const todayStr = useMemo(() => getTodayStr(), []);

  useEffect(() => {
    let active = true;
    fetchClients()
      .then((data) => {
        if (!active) return;
        setClients(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractErrorMessage(err, 'Failed to load clients.'));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter((c) => c.name.toLowerCase().includes(q));
  }, [clients, search]);

  async function handleAddClient(payload) {
    const created = await createClient(payload);
    setClients((prev) => [created, ...prev]);
    setShowAddModal(false);
    onNotify?.(`Added "${created.name}"`, 'success');
  }

  async function handleRenewClient(payload) {
    if (!renewTargetClient) return;
    const updated = await renewClient(renewTargetClient.id, payload);
    setClients((prev) =>
      prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
    );
    setRenewTargetClient(null);
    onNotify?.(
      `Renewed "${updated.name}" until ${formatDisplayDate(updated.endDate)}`,
      'success'
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img src="/ams-logo.png" alt="AMS Logo" className="brand-logo" />
            <span>{import.meta.env.VITE_APP_NAME || 'AMS Social Hub'}</span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            <PlusIcon size={16} />
            Add Client
          </button>
        </div>
      </header>

      <main className="page-container">
        <div className="home-toolbar">
          <div className="home-title-block">
            <h1>Clients</h1>
            <p className="home-subtitle">
              Track reels, posts, stories, and monthly schedules for every client.
            </p>
          </div>

          <div className="search-wrap">
            <span className="search-icon">
              <SearchIcon size={15} />
            </span>
            <input
              type="text"
              className="search-input"
              placeholder="Search client by name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search clients"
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
            <h2>No clients yet. Add your first client.</h2>
            <p>
              Create a client with campaign dates and content targets to start
              planning their social calendar.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setShowAddModal(true)}
            >
              <PlusIcon size={16} />
              Add Client
            </button>
          </div>
        ) : filteredClients.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <SearchIcon size={20} />
            </div>
            <h2>No matching clients</h2>
            <p>No client names matched &ldquo;{search.trim()}&rdquo;.</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSearch('')}
            >
              Clear Search
            </button>
          </div>
        ) : (
          <div className="clients-grid">
            {filteredClients.map((client) => {
              const totalEvents = Number(client.totalEvents) || 0;
              const postedCount = Number(client.postedCount) || 0;
              const inProgressCount = Number(client.inProgressCount) || 0;
              const completedCount = Number(client.completedCount) || 0;
              const postedPct = getProgressPercent(postedCount, totalEvents);
              const daysLeft = getDaysUntilDate(client.endDate, todayStr);
              const nextEvent = client.nextEvent || null;

              return (
                <div
                  key={client.id}
                  role="button"
                  tabIndex={0}
                  className="client-card client-card-clean"
                  onClick={() => navigate(`/clients/${client.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/clients/${client.id}`);
                    }
                  }}
                >
                  <div className="client-card-title-block">
                    <h2 className="client-card-name-lg">{client.name}</h2>
                    <span className="client-biz-pill">{client.businessType}</span>
                  </div>

                  <div className="client-card-range-row">
                    <span>
                      {formatShortWeekdayRange(client.startDate, client.endDate)}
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

                  <div className="client-overall-bar">
                    <div
                      className="client-overall-bar-fill"
                      style={{ width: `${postedPct}%` }}
                    />
                  </div>

                  <div className="client-status-line">
                    <strong>{postedCount}</strong> of {totalEvents} posted
                    {' · '}
                    {inProgressCount} in progress
                    {' · '}
                    {completedCount} completed
                  </div>

                  <div className="client-next-line">
                    {nextEvent ? (
                      <>
                        Next: {formatDayDateShort(nextEvent.date)}
                        {' · '}
                        {getEventCardHeading(nextEvent).toUpperCase()}
                        {' · '}
                        {nextEvent.title}
                      </>
                    ) : totalEvents > 0 ? (
                      'All scheduled content posted'
                    ) : (
                      'No events scheduled yet'
                    )}
                  </div>

                  <div className="client-card-footer">
                    <span className="client-card-open-hint">Open calendar →</span>
                    {/* Renew button temporarily hidden
                    <button
                      type="button"
                      className="btn-card-renew"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRenewTargetClient(client);
                      }}
                    >
                      <RefreshIcon size={13} />
                      Renew
                    </button>
                    */}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {showAddModal && (
        <ClientModal
          onSave={handleAddClient}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {renewTargetClient && (
        <RenewClientModal
          client={renewTargetClient}
          onRenew={handleRenewClient}
          onClose={() => setRenewTargetClient(null)}
        />
      )}
    </div>
  );
}
