import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchClientPortal, updateClientPassword } from '../api';
import { extractErrorMessage } from '../api/client';
import CampaignDayBanner from '../components/CampaignDayBanner';
import Modal from '../components/Modal';
import {
  clearClientToken,
  hasClientToken,
  setClientToken,
} from '../utils/auth';
import {
  CalendarIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  LogOutIcon,
} from '../components/Icons';
import {
  CAMPAIGN_STATUS_LABELS,
  EVENT_STATUSES,
  EVENT_TYPES,
  STATUS_LABELS,
  getEventCardHeading,
} from '../utils/constants';
import {
  buildCampaignDateMap,
  buildCampaignHoverTitle,
  getCampaignsForDate,
} from '../utils/campaignUtils';
import {
  buildDateRangeGrid,
  formatDateRange,
  formatDayDateShort,
  formatDisplayDate,
  formatTime12h,
  getDaysUntilDate,
  getRangeDayCount,
  getShortMonthName,
  getTodayStr,
  isDateInRange,
  isEventOverdue,
} from '../utils/dateUtils';

const SHORT_WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const TYPE_LEGEND = [
  { key: 'REEL', label: 'Reel', className: 'reel' },
  { key: 'CAROUSEL', label: 'Carousel', className: 'carousel' },
  { key: 'POST', label: 'Post', className: 'post' },
  { key: 'STORY', label: 'Story', className: 'story' },
  { key: 'OTHER', label: 'Other', className: 'other' },
];

function getSafeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function getProgressPercent(posted, target) {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((posted / target) * 100));
}

function computeCounts(events = []) {
  let reelsPosted = 0;
  let postsPosted = 0;
  let carouselsCount = 0;
  let storiesCount = 0;
  let otherCount = 0;

  for (const ev of events) {
    if (ev.type === 'REEL' && ev.status === 'POSTED') reelsPosted += 1;
    else if (ev.type === 'POST' && ev.status === 'POSTED') postsPosted += 1;
    else if (ev.type === 'CAROUSEL') {
      carouselsCount += 1;
      if (ev.status === 'POSTED') postsPosted += 1;
    } else if (ev.type === 'STORY') storiesCount += 1;
    else if (ev.type === 'OTHER') otherCount += 1;
  }

  return { reelsPosted, postsPosted, carouselsCount, storiesCount, otherCount };
}

export default function ClientPortalPage({ onNotify }) {
  const navigate = useNavigate();
  const todayStr = useMemo(() => getTodayStr(), []);

  const [client, setClient] = useState(null);
  const [events, setEvents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!hasClientToken()) {
      navigate('/login', { replace: true });
      return () => {
        active = false;
      };
    }

    fetchClientPortal()
      .then((res) => {
        if (!active) return;
        setClient(res.client);
        setEvents(Array.isArray(res.events) ? res.events : []);
        setCampaigns(Array.isArray(res.campaigns) ? res.campaigns : []);
        const defaultSelected = isDateInRange(
          todayStr,
          res.client.startDate,
          res.client.endDate
        )
          ? todayStr
          : res.client.startDate;
        setSelectedDate(defaultSelected);
        setLoadError('');
      })
      .catch((err) => {
        if (!active) return;
        const status = err?.response?.status;
        console.error('[ClientPortal load error]', status, err);
        if (status === 401 || status === 403) {
          clearClientToken();
          navigate('/login', { replace: true });
          return;
        }
        setLoadError(
          extractErrorMessage(
            err,
            'Could not load your content portal. Please try again.'
          )
        );
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navigate, todayStr]);

  const counts = useMemo(() => computeCounts(events), [events]);

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const rangeCells = useMemo(() => {
    if (!client) return [];
    return buildDateRangeGrid(client.startDate, client.endDate);
  }, [client]);

  const totalRangeDays = useMemo(() => {
    if (!client) return 0;
    return getRangeDayCount(client.startDate, client.endDate);
  }, [client]);

  const isTodayInRange = useMemo(() => {
    if (!client) return false;
    return isDateInRange(todayStr, client.startDate, client.endDate);
  }, [client, todayStr]);

  const todayTodoEvents = useMemo(
    () => events.filter((ev) => ev.date === todayStr && ev.status !== 'POSTED'),
    [events, todayStr]
  );

  const selectedDayEvents = useMemo(
    () => eventsByDate[selectedDate] || [],
    [eventsByDate, selectedDate]
  );

  const campaignDateMap = useMemo(
    () =>
      buildCampaignDateMap(
        campaigns,
        rangeCells.map((c) => c.dateStr),
        todayStr
      ),
    [campaigns, rangeCells, todayStr]
  );

  const todayCampaigns = useMemo(
    () => getCampaignsForDate(campaigns, todayStr, { isToday: true }),
    [campaigns, todayStr]
  );

  const selectedDayCampaigns = useMemo(
    () =>
      getCampaignsForDate(campaigns, selectedDate, {
        isToday: selectedDate === todayStr,
      }),
    [campaigns, selectedDate, todayStr]
  );

  const statusCounts = useMemo(() => {
    const map = {
      ALL: events.length,
      NOT_STARTED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      POSTED: 0,
    };
    for (const ev of events) {
      if (map[ev.status] !== undefined) map[ev.status] += 1;
    }
    return map;
  }, [events]);

  const typeCounts = useMemo(() => {
    const map = {
      ALL: events.length,
      REEL: 0,
      POST: 0,
      CAROUSEL: 0,
      STORY: 0,
      OTHER: 0,
    };
    for (const ev of events) {
      if (map[ev.type] !== undefined) map[ev.type] += 1;
    }
    return map;
  }, [events]);

  const filteredListEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchStatus = statusFilter === 'ALL' || ev.status === statusFilter;
      const matchType = typeFilter === 'ALL' || ev.type === typeFilter;
      return matchStatus && matchType;
    });
  }, [events, statusFilter, typeFilter]);

  function handleLogout() {
    clearClientToken();
    onNotify?.('Signed out', 'info');
    navigate('/login', { replace: true });
  }

  function closePasswordModal() {
    if (pwSaving) return;
    setPwModalOpen(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrentPw(false);
    setShowNewPw(false);
    setShowConfirmPw(false);
    setPwError('');
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    if (!currentPassword) {
      setPwError('Enter your current password.');
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      setPwError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('New passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const res = await updateClientPassword({ currentPassword, newPassword });
      setClientToken(res.token);
      setPwModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify?.('Password updated successfully', 'success');
    } catch (err) {
      setPwError(extractErrorMessage(err, 'Failed to update password.'));
    } finally {
      setPwSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="admin-boot-screen">
        <div className="spinner" />
        <span>Loading your content schedule...</span>
      </div>
    );
  }

  if (loadError || !client) {
    return (
      <div className="admin-boot-screen">
        <div className="banner-error" style={{ maxWidth: 460 }}>
          <span>{loadError || 'Unable to load portal data.'}</span>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Retry
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
          >
            Back to Login
          </button>
        </div>
      </div>
    );
  }

  const daysLeft = getDaysUntilDate(client.endDate, todayStr);

  return (
    <div className="app-shell portal-shell">
      <header className="topbar portal-topbar">
        <div className="topbar-inner">
          <div className="portal-topbar-brand">
            <img
              src="/ams-full-logo.png"
              alt="Aarti Multi Services Pvt. Ltd."
              className="portal-nav-logo"
            />
          </div>

          <div className="portal-topbar-actions">
            <button
              type="button"
              className="btn portal-password-btn"
              onClick={() => setPwModalOpen(true)}
            >
              <LockIcon size={14} />
              Change Password
            </button>
            <button
              type="button"
              className="btn portal-logout-btn"
              onClick={handleLogout}
            >
              <LogOutIcon size={14} />
              Sign out
            </button>
          </div>

          <button
            type="button"
            className="portal-mobile-logout-icon"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOutIcon size={17} />
          </button>
        </div>
      </header>

      <main className="page-container">
        <div className="portal-hero-banner">
          <div>
            <div className="calendar-title-row">
              <h1>{client.name}</h1>
              <span className="client-type-badge">{client.businessType}</span>
            </div>
            <div className="client-card-dates" style={{ marginTop: 6 }}>
              <CalendarIcon size={14} />
              <span>{formatDateRange(client.startDate, client.endDate)}</span>
              {daysLeft !== null && daysLeft < 0 && (
                <span className="plan-status-badge expired">Ended</span>
              )}
              {daysLeft !== null && daysLeft >= 0 && daysLeft <= 7 && (
                <span className="plan-status-badge ending-soon">
                  {daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
                </span>
              )}
            </div>
          </div>

          <div className="portal-hero-email">
            <span>Signed in as</span>
            <strong>{client.email}</strong>
          </div>
        </div>

        {/* Progress Cards */}
        <div className="stats-grid stats-grid-5">
          <div className="stat-card type-REEL">
            <div className="stat-label-row">
              <span className="stat-heading">Reels</span>
              <span className="stat-pill reel" />
            </div>
            <div className="stat-value">
              {counts.reelsPosted} <span>/ {client.reelsTarget}</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill reel"
                style={{
                  width: `${getProgressPercent(counts.reelsPosted, client.reelsTarget)}%`,
                }}
              />
            </div>
          </div>

          <div className="stat-card type-POST">
            <div className="stat-label-row">
              <span className="stat-heading">Posts</span>
              <span className="stat-pill post" />
            </div>
            <div className="stat-value">
              {counts.postsPosted} <span>/ {client.postsTarget}</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill post"
                style={{
                  width: `${getProgressPercent(counts.postsPosted, client.postsTarget)}%`,
                }}
              />
            </div>
          </div>

          <div className="stat-card type-CAROUSEL">
            <div className="stat-label-row">
              <span className="stat-heading">Carousel</span>
              <span className="stat-pill carousel" />
            </div>
            <div className="stat-value">{counts.carouselsCount}</div>
          </div>

          <div className="stat-card type-STORY">
            <div className="stat-label-row">
              <span className="stat-heading">Story</span>
              <span className="stat-pill story" />
            </div>
            <div className="stat-value">{counts.storiesCount}</div>
          </div>

          <div className="stat-card type-OTHER">
            <div className="stat-label-row">
              <span className="stat-heading">Other</span>
              <span className="stat-pill other" />
            </div>
            <div className="stat-value">{counts.otherCount}</div>
          </div>
        </div>

        {/* Today's To-Do (Read-Only) */}
        <section className="todo-card" aria-label="Today's scheduled items">
          <div className="todo-card-header">
            <div className="todo-title-group">
              <h2>Today&rsquo;s Schedule</h2>
              <span className="todo-date-pill">
                {formatDisplayDate(todayStr)}
              </span>
            </div>
            <span
              className={`todo-count-badge ${todayTodoEvents.length === 0 ? 'done' : ''}`}
            >
              {todayTodoEvents.length === 0
                ? 'All posted'
                : `${todayTodoEvents.length} upcoming`}
            </span>
          </div>

          {todayCampaigns.length > 0 && (
            <div style={{ padding: '12px 18px 0' }}>
              <CampaignDayBanner entries={todayCampaigns} />
            </div>
          )}

          {todayTodoEvents.length === 0 ? (
            <div className="todo-empty">
              No pending items scheduled for today.
            </div>
          ) : (
            <div className="todo-list">
              {todayTodoEvents.map((ev) => {
                const headingLabel = getEventCardHeading(ev);
                const timeLabel = formatTime12h(ev.time);
                const safeHref = getSafeExternalUrl(ev.link);

                return (
                  <div key={ev.id} className="todo-item">
                    <div className="todo-item-body" style={{ cursor: 'default' }}>
                      <span className={`type-tag type-${ev.type}`}>
                        {headingLabel}
                      </span>
                      <span className="todo-item-title">{ev.title}</span>
                    </div>

                    <div className="todo-item-right">
                      {timeLabel && (
                        <span className="todo-time-badge">{timeLabel}</span>
                      )}
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-icon schedule-icon-btn"
                          title="Open link"
                        >
                          <ExternalLinkIcon size={13} />
                        </a>
                      )}
                      <span className="status-badge">
                        <span className={`status-dot ${ev.status}`} />
                        {STATUS_LABELS[ev.status] || ev.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Continuous Split View Calendar (Read-Only) */}
        <section
          className="schedule-split-card"
          aria-label="Content calendar"
        >
          <aside className="schedule-mini-cal">
            <div className="schedule-cal-range-head">
              <span className="schedule-cal-month">
                {formatDateRange(client.startDate, client.endDate)}
              </span>
              <span className="schedule-range-pill">
                {totalRangeDays} {totalRangeDays === 1 ? 'day' : 'days'}
              </span>
            </div>

            <div className="schedule-weekdays" aria-hidden="true">
              {SHORT_WEEKDAYS.map((day, idx) => (
                <span key={`${day}-${idx}`} className="schedule-weekday">
                  {day}
                </span>
              ))}
            </div>

            <div className="schedule-mini-grid" role="grid">
              {rangeCells.map((cell) => {
                const inRange = isDateInRange(
                  cell.dateStr,
                  client.startDate,
                  client.endDate
                );
                const showMonthTag =
                  inRange &&
                  (cell.day === 1 || cell.dateStr === client.startDate);
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayStr;
                const dayEvents = inRange ? eventsByDate[cell.dateStr] || [] : [];
                const hasOverdue = dayEvents.some((ev) =>
                  isEventOverdue(ev, todayStr)
                );
                const dotEvents = dayEvents.slice(0, 3);
                const hasExtra = dayEvents.length > 3;
                const dayCampaigns = campaignDateMap[cell.dateStr] || [];
                const hasCampaign = dayCampaigns.length > 0;
                const hoverTooltip = hasCampaign
                  ? buildCampaignHoverTitle(dayCampaigns)
                  : '';
                const shortTooltip = hasCampaign
                  ? dayCampaigns.map((d) => d.campaign.title).join(' • ')
                  : '';

                const classes = [
                  'schedule-day-btn',
                  !inRange ? 'disabled' : '',
                  isToday ? 'today' : '',
                  isSelected ? 'selected' : '',
                  hasOverdue && !isSelected ? 'has-overdue' : '',
                  hasCampaign ? 'has-campaign' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    title={hoverTooltip || undefined}
                    data-ad-tip={shortTooltip || undefined}
                    className={classes}
                    disabled={!inRange}
                    onClick={() => {
                      if (inRange) setSelectedDate(cell.dateStr);
                    }}
                  >
                    {showMonthTag && (
                      <span className="schedule-day-month-tag">
                        {getShortMonthName(cell.monthIndex)}
                      </span>
                    )}
                    <span
                      className={`schedule-day-num ${hasCampaign ? 'campaign-underlined' : ''}`}
                    >
                      {cell.day}
                    </span>
                    <span className="schedule-day-dots" aria-hidden="true">
                      {dotEvents.map((ev) => (
                        <span
                          key={ev.id}
                          className={`schedule-dot type-${ev.type} ${ev.status === 'POSTED' ? 'is-posted' : ''}`}
                        />
                      ))}
                      {hasExtra && <span className="schedule-dot-more" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="schedule-mini-footer">
              <span className="schedule-month-meta">
                {events.length} {events.length === 1 ? 'item' : 'items'} in plan
              </span>
              {isTodayInRange && selectedDate !== todayStr && (
                <button
                  type="button"
                  className="schedule-today-link"
                  onClick={() => setSelectedDate(todayStr)}
                >
                  Today
                </button>
              )}
            </div>

            <div className="schedule-dot-legend">
              {TYPE_LEGEND.map((item) => (
                <span key={item.key} className="schedule-legend-chip">
                  <span className={`legend-swatch ${item.className}`} />
                  {item.label}
                </span>
              ))}
              <span className="schedule-legend-chip">
                <span className="legend-campaign-underline" />
                Ad running
              </span>
            </div>
          </aside>

          <div className="schedule-day-panel">
            <div className="schedule-day-header">
              <div className="schedule-day-heading">
                <h2>{formatDayDateShort(selectedDate)}</h2>
                <span className="schedule-day-count">
                  {selectedDayEvents.length}{' '}
                  {selectedDayEvents.length === 1 ? 'item' : 'items'}
                </span>
                {selectedDate === todayStr && (
                  <span className="schedule-today-badge">Today</span>
                )}
              </div>
            </div>

            <div className="schedule-day-divider" />

            <CampaignDayBanner entries={selectedDayCampaigns} />

            {selectedDayEvents.length === 0 ? (
              <div className="schedule-empty-day">
                <div className="schedule-empty-icon">
                  <CalendarIcon size={20} />
                </div>
                <p>
                  No content scheduled for{' '}
                  <strong>{formatDayDateShort(selectedDate)}</strong>.
                </p>
              </div>
            ) : (
              <div className="schedule-task-list">
                {selectedDayEvents.map((ev) => {
                  const headingLabel = getEventCardHeading(ev);
                  const timeLabel = formatTime12h(ev.time);
                  const overdue = isEventOverdue(ev, todayStr);
                  const isPosted = ev.status === 'POSTED';
                  const safeHref = getSafeExternalUrl(ev.link);

                  return (
                    <div
                      key={ev.id}
                      className={`schedule-task-item type-${ev.type} ${isPosted ? 'is-posted' : ''}`}
                    >
                      <div className="schedule-task-body" style={{ cursor: 'default' }}>
                        <div className="schedule-task-meta">
                          <span
                            className={`schedule-type-label type-${ev.type}`}
                          >
                            {headingLabel}
                          </span>
                          {timeLabel && (
                            <>
                              <span
                                className="schedule-meta-sep"
                                aria-hidden="true"
                              >
                                •
                              </span>
                              <span className="schedule-task-time">
                                {timeLabel}
                              </span>
                            </>
                          )}
                          {overdue && (
                            <span className="schedule-overdue-pill">
                              Overdue
                            </span>
                          )}
                        </div>
                        <div className="schedule-task-title">{ev.title}</div>
                        {ev.concept && (
                          <div className="schedule-task-concept">
                            <span className="concept-label">Concept:</span>{' '}
                            {ev.concept}
                          </div>
                        )}
                        {ev.notes && (
                          <div className="schedule-task-notes">{ev.notes}</div>
                        )}
                      </div>

                      <div className="schedule-task-controls">
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-icon schedule-icon-btn"
                            title="Open link"
                          >
                            <ExternalLinkIcon size={14} />
                          </a>
                        )}
                        <span className={`portal-status-pill ${ev.status}`}>
                          <span className={`status-dot ${ev.status}`} />
                          {STATUS_LABELS[ev.status] || ev.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* All Tasks (Read-Only with filters) */}
        <section className="tasks-section" aria-label="All tasks">
          <div className="tasks-header">
            <div className="tasks-header-top">
              <div className="tasks-title-block">
                <h2>All Tasks</h2>
                <span className="tasks-count-label">
                  {filteredListEvents.length} of {events.length} shown
                </span>
              </div>
            </div>

            <div className="tasks-filters-stack">
              <div className="filter-group-row">
                <span className="filter-group-label">Status</span>
                <div className="status-filters">
                  <button
                    type="button"
                    className={`filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('ALL')}
                  >
                    All <span className="filter-count">{statusCounts.ALL}</span>
                  </button>
                  {EVENT_STATUSES.map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      className={`filter-pill ${statusFilter === st.value ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st.value)}
                    >
                      <span className={`status-dot ${st.value}`} />
                      {st.label}
                      <span className="filter-count">
                        {statusCounts[st.value]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-group-row">
                <span className="filter-group-label">Type</span>
                <div className="status-filters">
                  <button
                    type="button"
                    className={`filter-pill ${typeFilter === 'ALL' ? 'active' : ''}`}
                    onClick={() => setTypeFilter('ALL')}
                  >
                    All <span className="filter-count">{typeCounts.ALL}</span>
                  </button>
                  {EVENT_TYPES.map((tp) => (
                    <button
                      key={tp.value}
                      type="button"
                      className={`filter-pill ${typeFilter === tp.value ? 'active' : ''}`}
                      onClick={() => setTypeFilter(tp.value)}
                    >
                      <span
                        className={`legend-swatch ${tp.value.toLowerCase()}`}
                      />
                      {tp.label}
                      <span className="filter-count">
                        {typeCounts[tp.value]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {events.length === 0 ? (
            <div className="tasks-empty">No content scheduled yet.</div>
          ) : filteredListEvents.length === 0 ? (
            <div className="tasks-empty">
              No tasks match the selected filters.
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setStatusFilter('ALL');
                  setTypeFilter('ALL');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="tasks-list">
              {filteredListEvents.map((ev) => {
                const overdue = isEventOverdue(ev, todayStr);
                const headingLabel = getEventCardHeading(ev);
                const timeLabel = formatTime12h(ev.time);
                const safeHref = getSafeExternalUrl(ev.link);

                return (
                  <div
                    key={ev.id}
                    className={`task-row ${overdue ? 'overdue' : ''}`}
                  >
                    <div className="task-row-main">
                      <div className="task-row-meta">
                        <span className={`type-tag type-${ev.type}`}>
                          {headingLabel}
                        </span>
                        <span className="task-row-date">
                          <CalendarIcon size={13} />
                          {formatDisplayDate(ev.date)}
                          {timeLabel ? ` • ${timeLabel}` : ''}
                        </span>
                        {overdue && (
                          <span className="task-overdue-badge">Overdue</span>
                        )}
                      </div>
                      <div className="task-row-title">{ev.title}</div>
                      {ev.concept && (
                        <div className="task-row-concept">
                          <span className="concept-label">Concept:</span>{' '}
                          {ev.concept}
                        </div>
                      )}
                      {ev.notes && (
                        <div className="task-row-notes">{ev.notes}</div>
                      )}
                    </div>

                    <div className="task-row-right">
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-icon schedule-icon-btn"
                          title="Open link"
                        >
                          <ExternalLinkIcon size={14} />
                        </a>
                      )}
                      <span className={`portal-status-pill ${ev.status}`}>
                        <span className={`status-dot ${ev.status}`} />
                        {STATUS_LABELS[ev.status] || ev.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Campaigns (Read-Only) */}
        <section className="campaigns-section" aria-label="Campaigns">
          <div className="campaigns-section-head">
            <div className="tasks-title-block">
              <h2>Ad Campaigns</h2>
              <span className="tasks-count-label">
                {campaigns.length} {campaigns.length === 1 ? 'ad' : 'ads'}
              </span>
            </div>
          </div>

          {campaigns.length === 0 ? (
            <div className="ad-empty-card">No active ad campaigns yet.</div>
          ) : (
            <div className="campaigns-grid">
              {campaigns.map((camp, index) => {
                const safeHref = getSafeExternalUrl(camp.link);
                const budgetDisplay = [camp.budget, camp.duration]
                  .filter(Boolean)
                  .join(' for ');

                return (
                  <article key={camp.id} className="ad-card">
                    <div className="ad-card-top">
                      <div className="ad-card-badges">
                        <span className="ad-pill">Ad {index + 1}</span>
                        {camp.platform && (
                          <span className="campaign-platform-pill">
                            {camp.platform}
                          </span>
                        )}
                        {safeHref && (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="campaign-ext-link"
                            title="Open campaign link"
                          >
                            <ExternalLinkIcon size={13} />
                          </a>
                        )}
                      </div>

                      <span className="portal-campaign-status">
                        <span className={`campaign-dot ${camp.status}`} />
                        {CAMPAIGN_STATUS_LABELS[camp.status] || camp.status}
                      </span>
                    </div>

                    <h3 className="ad-card-title">{camp.title}</h3>

                    <div className="ad-fields">
                      {camp.objective && (
                        <div className="ad-field-block">
                          <div className="ad-field-label">Objective</div>
                          <div className="ad-field-value">{camp.objective}</div>
                        </div>
                      )}
                      {camp.notes && (
                        <div className="ad-field-block">
                          <div className="ad-field-label">Audience</div>
                          <div className="ad-field-value">{camp.notes}</div>
                        </div>
                      )}
                      {camp.cta && (
                        <div className="ad-field-block">
                          <div className="ad-field-label">Creative and CTA</div>
                          <div className="ad-field-value">{camp.cta}</div>
                        </div>
                      )}
                      {budgetDisplay && (
                        <div className="ad-field-block">
                          <div className="ad-field-label">Starting budget</div>
                          <div className="ad-field-value">{budgetDisplay}</div>
                        </div>
                      )}
                      {(camp.startDate || camp.endDate) && (
                        <div className="ad-field-block">
                          <div className="ad-field-label">Dates</div>
                          <div className="ad-field-value">
                            {camp.startDate
                              ? formatDisplayDate(camp.startDate)
                              : '—'}
                            {' – '}
                            {camp.endDate
                              ? formatDisplayDate(camp.endDate)
                              : '—'}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <div className="portal-mobile-footer-actions">
          <button
            type="button"
            className="btn portal-password-btn"
            onClick={() => setPwModalOpen(true)}
          >
            <LockIcon size={14} />
            Change Password
          </button>
          <button
            type="button"
            className="btn portal-logout-btn"
            onClick={handleLogout}
          >
            <LogOutIcon size={14} />
            Sign out
          </button>
        </div>
      </main>

      {pwModalOpen && (
        <Modal
          title="Change Password"
          size="sm"
          onClose={closePasswordModal}
          footer={
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closePasswordModal}
                disabled={pwSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="portal-password-form"
                className="btn btn-primary"
                disabled={pwSaving}
              >
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          }
        >
          <form
            id="portal-password-form"
            onSubmit={handleChangePassword}
            style={{ display: 'contents' }}
          >
            {pwError && <div className="form-alert">{pwError}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="cp-current">
                Current password
              </label>
              <div className="password-input-wrap">
                <input
                  id="cp-current"
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="form-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  aria-label={showCurrentPw ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cp-new">
                New password
              </label>
              <div className="password-input-wrap">
                <input
                  id="cp-new"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowNewPw((v) => !v)}
                  aria-label={showNewPw ? 'Hide password' : 'Show password'}
                >
                  {showNewPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="cp-confirm">
                Confirm new password
              </label>
              <div className="password-input-wrap">
                <input
                  id="cp-confirm"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="form-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPw ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
