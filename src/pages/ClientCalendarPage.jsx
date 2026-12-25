import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  createCampaign,
  createEvent,
  deleteCampaign,
  deleteClient,
  deleteEvent,
  fetchCampaigns,
  fetchClientById,
  renewClient,
  updateCampaign,
  updateClient,
  updateEvent,
} from '../api';
import { extractErrorMessage } from '../api/client';
import CampaignModal from '../components/CampaignModal';
import ClientModal from '../components/ClientModal';
import ConfirmModal from '../components/ConfirmModal';
import DayEventsModal from '../components/DayEventsModal';
import EventModal from '../components/EventModal';
import RenewClientModal from '../components/RenewClientModal';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CloseIcon,
  EditIcon,
  ExternalLinkIcon,
  PlusIcon,
  // RefreshIcon,
  TrashIcon,
} from '../components/Icons';
import {
  CAMPAIGN_STATUSES,
  CAMPAIGN_STATUS_LABELS,
  EVENT_STATUSES,
  EVENT_TYPES,
  STATUS_LABELS,
  getEventCardHeading,
} from '../utils/constants';
import {
  WEEKDAYS,
  buildDateRangeGrid,
  formatDateRange,
  formatDisplayDate,
  formatTime12h,
  getDaysUntilDate,
  getRangeDayCount,
  getShortMonthName,
  getTodayStr,
  isDateInRange,
  isEventOverdue,
} from '../utils/dateUtils';

function computeCounts(events = []) {
  let reelsPosted = 0;
  let postsPosted = 0;
  let carouselsCount = 0;
  let storiesCount = 0;
  let otherCount = 0;

  for (const ev of events) {
    if (ev.type === 'REEL' && ev.status === 'POSTED') {
      reelsPosted += 1;
    } else if (ev.type === 'POST' && ev.status === 'POSTED') {
      postsPosted += 1;
    } else if (ev.type === 'CAROUSEL') {
      carouselsCount += 1;
      if (ev.status === 'POSTED') postsPosted += 1;
    } else if (ev.type === 'STORY') {
      storiesCount += 1;
    } else if (ev.type === 'OTHER') {
      otherCount += 1;
    }
  }

  return { reelsPosted, postsPosted, carouselsCount, storiesCount, otherCount };
}

function sortEvents(events) {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const tA = a.time || '99:99';
    const tB = b.time || '99:99';
    if (tA !== tB) return tA < tB ? -1 : 1;
    return a.id - b.id;
  });
}

function getProgressPercent(posted, target) {
  if (!target || target <= 0) return 0;
  return Math.min(100, Math.round((posted / target) * 100));
}

export default function ClientCalendarPage({ onNotify }) {
  const { id } = useParams();
  const navigate = useNavigate();

  const [client, setClient] = useState(null);
  const [events, setEvents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showEditClient, setShowEditClient] = useState(false);
  const [showRenewClient, setShowRenewClient] = useState(false);
  const [showDeleteClient, setShowDeleteClient] = useState(false);
  const [deletingClient, setDeletingClient] = useState(false);

  const [eventModalState, setEventModalState] = useState(null);
  const [dayListDate, setDayListDate] = useState(null);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [completingTodoId, setCompletingTodoId] = useState(null);
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState(null);
  const [deletingListEvent, setDeletingListEvent] = useState(false);

  const [campaignModalState, setCampaignModalState] = useState(null);
  const [updatingCampaignId, setUpdatingCampaignId] = useState(null);
  const [pendingDeleteCampaign, setPendingDeleteCampaign] = useState(null);
  const [deletingCampaign, setDeletingCampaign] = useState(false);

  const todayStr = useMemo(() => getTodayStr(), []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchClientById(id),
      fetchCampaigns(id).catch(() => []),
    ])
      .then(([data, campaignList]) => {
        if (!active) return;
        setClient(data);
        setEvents(sortEvents(data.events || []));
        setCampaigns(Array.isArray(campaignList) ? campaignList : []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setClient(null);
        setEvents([]);
        setCampaigns([]);
        setError(extractErrorMessage(err, 'Failed to load client calendar.'));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const counts = useMemo(() => computeCounts(events), [events]);

  const statusCounts = useMemo(() => {
    const map = {
      ALL: events.length,
      NOT_STARTED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      POSTED: 0,
    };
    for (const ev of events) {
      if (map[ev.status] !== undefined) {
        map[ev.status] += 1;
      }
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
      if (map[ev.type] !== undefined) {
        map[ev.type] += 1;
      }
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

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const todayTodoEvents = useMemo(() => {
    return events.filter(
      (ev) => ev.date === todayStr && ev.status !== 'POSTED'
    );
  }, [events, todayStr]);

  const rangeCells = useMemo(() => {
    if (!client) return [];
    return buildDateRangeGrid(client.startDate, client.endDate);
  }, [client]);

  const totalRangeDays = useMemo(() => {
    if (!client) return 0;
    return getRangeDayCount(client.startDate, client.endDate);
  }, [client]);

  async function handleUpdateClient(payload) {
    const updated = await updateClient(client.id, payload);
    setClient(updated);
    setEvents(sortEvents(updated.events || []));
    setShowEditClient(false);
    onNotify?.('Client updated', 'success');
  }

  async function handleRenewClient(payload) {
    const updated = await renewClient(client.id, payload);
    setClient(updated);
    setEvents(sortEvents(updated.events || []));
    setShowRenewClient(false);
    onNotify?.(`Renewed until ${formatDisplayDate(updated.endDate)}`, 'success');
  }

  async function handleDeleteClient() {
    setDeletingClient(true);
    try {
      await deleteClient(client.id);
      onNotify?.(`Deleted "${client.name}"`, 'success');
      navigate('/');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete client.'));
      setDeletingClient(false);
      setShowDeleteClient(false);
    }
  }

  async function handleSaveEvent(payload) {
    if (eventModalState?.mode === 'edit') {
      const updated = await updateEvent(eventModalState.event.id, payload);
      setEvents((prev) =>
        sortEvents(prev.map((ev) => (ev.id === updated.id ? updated : ev)))
      );
      onNotify?.('Event updated', 'success');
    } else {
      const created = await createEvent(client.id, payload);
      setEvents((prev) => sortEvents([...prev, created]));
      onNotify?.('Event added', 'success');
    }
    setEventModalState(null);
  }

  async function handleDeleteEvent(eventId) {
    await deleteEvent(eventId);
    setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    setEventModalState(null);
    onNotify?.('Event deleted', 'success');
  }

  async function handleConfirmListDelete() {
    if (!pendingDeleteEvent) return;
    setDeletingListEvent(true);
    try {
      await deleteEvent(pendingDeleteEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== pendingDeleteEvent.id));
      setPendingDeleteEvent(null);
      onNotify?.('Event deleted', 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete event.'));
    } finally {
      setDeletingListEvent(false);
    }
  }

  async function handleInlineStatusChange(ev, nextStatus) {
    if (ev.status === nextStatus) return;
    setUpdatingStatusId(ev.id);
    try {
      const updated = await updateEvent(ev.id, { status: nextStatus });
      setEvents((prev) =>
        sortEvents(prev.map((item) => (item.id === updated.id ? updated : item)))
      );
      onNotify?.(`Status updated to ${STATUS_LABELS[nextStatus] || nextStatus}`, 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleCompleteTodo(ev) {
    setCompletingTodoId(ev.id);
    try {
      const updated = await updateEvent(ev.id, { status: 'POSTED' });
      setEvents((prev) =>
        sortEvents(prev.map((item) => (item.id === updated.id ? updated : item)))
      );
      onNotify?.(`Marked "${ev.title}" as Posted`, 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to mark task as done.'));
    } finally {
      setCompletingTodoId(null);
    }
  }

  async function handleSaveCampaign(payload) {
    if (campaignModalState?.mode === 'edit') {
      const updated = await updateCampaign(campaignModalState.campaign.id, payload);
      setCampaigns((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      onNotify?.('Campaign updated', 'success');
    } else {
      const created = await createCampaign(client.id, payload);
      setCampaigns((prev) => [created, ...prev]);
      onNotify?.('Campaign added', 'success');
    }
    setCampaignModalState(null);
  }

  async function handleDeleteCampaignFromModal(campaignId) {
    await deleteCampaign(campaignId);
    setCampaigns((prev) => prev.filter((c) => c.id !== campaignId));
    setCampaignModalState(null);
    onNotify?.('Campaign deleted', 'success');
  }

  async function handleConfirmListDeleteCampaign() {
    if (!pendingDeleteCampaign) return;
    setDeletingCampaign(true);
    try {
      await deleteCampaign(pendingDeleteCampaign.id);
      setCampaigns((prev) =>
        prev.filter((c) => c.id !== pendingDeleteCampaign.id)
      );
      setPendingDeleteCampaign(null);
      onNotify?.('Campaign deleted', 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete campaign.'));
    } finally {
      setDeletingCampaign(false);
    }
  }

  async function handleInlineCampaignStatus(campaign, nextStatus) {
    if (campaign.status === nextStatus) return;
    setUpdatingCampaignId(campaign.id);
    try {
      const updated = await updateCampaign(campaign.id, { status: nextStatus });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === updated.id ? updated : c))
      );
      onNotify?.(
        `Campaign status: ${CAMPAIGN_STATUS_LABELS[nextStatus] || nextStatus}`,
        'success'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update campaign status.'));
    } finally {
      setUpdatingCampaignId(null);
    }
  }

  function openAddEvent(dateStr) {
    setDayListDate(null);
    setEventModalState({ mode: 'add', date: dateStr });
  }

  function openAddTaskFromList() {
    const defaultDate =
      client && isDateInRange(todayStr, client.startDate, client.endDate)
        ? todayStr
        : client?.startDate || todayStr;
    openAddEvent(defaultDate);
  }

  function openEditEvent(event) {
    setDayListDate(null);
    setEventModalState({ mode: 'edit', event });
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <img src="/ams-logo.png" alt="AMS Logo" className="brand-logo" />
            <span>{import.meta.env.VITE_APP_NAME || 'AMS Social Hub'}</span>
          </Link>
          <Link to="/" className="btn btn-secondary">
            <ArrowLeftIcon size={15} />
            All Clients
          </Link>
        </div>
      </header>

      <main className="page-container">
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
            <span>Loading calendar...</span>
          </div>
        ) : !client ? (
          <div className="empty-state">
            <h2>Client not found</h2>
            <p>This client may have been deleted or the link is invalid.</p>
            <Link to="/" className="btn btn-primary">
              Back to Home
            </Link>
          </div>
        ) : (
          <>
            <div className="calendar-page-header">
              <div className="calendar-client-info">
                <Link to="/" className="back-link">
                  <ArrowLeftIcon size={14} />
                  Back to clients
                </Link>
                <div className="calendar-title-row">
                  <h1>{client.name}</h1>
                  <span className="client-type-badge">{client.businessType}</span>
                </div>
                <div className="client-card-dates">
                  <CalendarIcon size={14} />
                  <span>{formatDateRange(client.startDate, client.endDate)}</span>
                  {(() => {
                    const daysLeft = getDaysUntilDate(client.endDate, todayStr);
                    if (daysLeft === null) return null;
                    if (daysLeft < 0) {
                      return <span className="plan-status-badge expired">Ended</span>;
                    }
                    if (daysLeft <= 7) {
                      return (
                        <span className="plan-status-badge ending-soon">
                          {daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
                        </span>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>

              <div className="calendar-actions">
                {/* Renew button temporarily hidden
                <button
                  type="button"
                  className="btn btn-renew"
                  onClick={() => setShowRenewClient(true)}
                >
                  <RefreshIcon size={15} />
                  Renew
                </button>
                */}
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowEditClient(true)}
                >
                  <EditIcon size={15} />
                  Edit Client
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => setShowDeleteClient(true)}
                >
                  <TrashIcon size={15} />
                  Delete Client
                </button>
              </div>
            </div>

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

            <section className="todo-card" aria-label="Today's To-Do list">
              <div className="todo-card-header">
                <div className="todo-title-group">
                  <h2>Today&rsquo;s To-Do</h2>
                  <span className="todo-date-pill">
                    {formatDisplayDate(todayStr)}
                  </span>
                </div>
                <span
                  className={`todo-count-badge ${todayTodoEvents.length === 0 ? 'done' : ''}`}
                >
                  {todayTodoEvents.length === 0
                    ? 'All done'
                    : `${todayTodoEvents.length} pending`}
                </span>
              </div>

              {todayTodoEvents.length === 0 ? (
                <div className="todo-empty">
                  No pending tasks for today. Checked-off tasks are marked as Posted and hidden here.
                </div>
              ) : (
                <div className="todo-list">
                  {todayTodoEvents.map((ev) => {
                    const headingLabel = getEventCardHeading(ev);
                    const timeLabel = formatTime12h(ev.time);
                    const isCompleting = completingTodoId === ev.id;

                    return (
                      <div
                        key={ev.id}
                        className={`todo-item ${isCompleting ? 'completing' : ''}`}
                      >
                        <label className="todo-check-wrap" title="Tick to mark as Posted">
                          <input
                            type="checkbox"
                            className="todo-checkbox"
                            checked={false}
                            disabled={isCompleting}
                            onChange={() => handleCompleteTodo(ev)}
                          />
                        </label>

                        <button
                          type="button"
                          className="todo-item-body"
                          onClick={() => openEditEvent(ev)}
                        >
                          <span className={`type-tag type-${ev.type}`}>
                            {headingLabel}
                          </span>
                          <span className="todo-item-title">{ev.title}</span>
                        </button>

                        <div className="todo-item-right">
                          {timeLabel && (
                            <span className="todo-time-badge">{timeLabel}</span>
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

            <section className="calendar-card">
              <div className="calendar-toolbar">
                <div className="cal-range-heading">
                  <span className="cal-range-title">
                    {formatDateRange(client.startDate, client.endDate)}
                  </span>
                  <span className="cal-range-days-pill">
                    {totalRangeDays} {totalRangeDays === 1 ? 'day' : 'days'}
                  </span>
                </div>

                <div className="legend-row">
                  <div className="legend-group">
                    <span className="legend-item">
                      <span className="legend-swatch reel" /> Reel
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch carousel" /> Carousel
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch post" /> Post
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch story" /> Story
                    </span>
                    <span className="legend-item">
                      <span className="legend-swatch other" /> Other
                    </span>
                  </div>
                  <span className="legend-divider" />
                  <div className="legend-group">
                    <span className="legend-item">
                      <span className="status-dot NOT_STARTED" /> Not Started
                    </span>
                    <span className="legend-item">
                      <span className="status-dot IN_PROGRESS" /> In Progress
                    </span>
                    <span className="legend-item">
                      <span className="status-dot COMPLETED" /> Completed
                    </span>
                    <span className="legend-item">
                      <span className="status-dot POSTED" /> Posted
                    </span>
                    <span className="legend-item">
                      <span className="legend-overdue" /> Overdue
                    </span>
                  </div>
                </div>
              </div>

              <div className="calendar-scroll">
                <div className="calendar-weekdays">
                  {WEEKDAYS.map((day) => (
                    <div key={day} className="weekday-cell">
                      {day}
                    </div>
                  ))}
                </div>

                <div className="calendar-grid">
                  {rangeCells.map((cell) => {
                    const inRange = isDateInRange(
                      cell.dateStr,
                      client.startDate,
                      client.endDate
                    );
                    const showMonthTag =
                      inRange &&
                      (cell.day === 1 || cell.dateStr === client.startDate);
                    const isToday = cell.dateStr === todayStr;
                    const dayEvents = inRange ? eventsByDate[cell.dateStr] || [] : [];
                    const visibleEvents = dayEvents.slice(0, 3);
                    const remainingCount = dayEvents.length - visibleEvents.length;

                    const cellClasses = [
                      'day-cell',
                      inRange ? 'in-range' : 'disabled',
                      isToday ? 'today' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <div
                        key={cell.dateStr}
                        className={cellClasses}
                        onClick={() => {
                          if (inRange) openAddEvent(cell.dateStr);
                        }}
                      >
                        <div className="day-cell-header">
                          <span className="day-number-wrap">
                            <span className="day-number">{cell.day}</span>
                            {showMonthTag && (
                              <span className="day-month-tag">
                                {getShortMonthName(cell.monthIndex)}
                              </span>
                            )}
                          </span>
                          {inRange && (
                            <button
                              type="button"
                              className="day-add-btn"
                              title={`Add event on ${cell.dateStr}`}
                              aria-label={`Add event on ${cell.dateStr}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openAddEvent(cell.dateStr);
                              }}
                            >
                              <PlusIcon size={13} />
                            </button>
                          )}
                        </div>

                        <div className="day-events">
                          {visibleEvents.map((ev) => {
                            const overdue = isEventOverdue(ev, todayStr);
                            const headingLabel = getEventCardHeading(ev);
                            const timeLabel = formatTime12h(ev.time);

                            return (
                              <button
                                key={ev.id}
                                type="button"
                                className={`cal-event-card type-${ev.type} ${overdue ? 'overdue' : ''}`}
                                title={`${headingLabel}${timeLabel ? ` • ${timeLabel}` : ''}: ${ev.title} (${STATUS_LABELS[ev.status] || ev.status})${overdue ? ' — Overdue' : ''}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditEvent(ev);
                                }}
                              >
                                <div className="cal-event-top">
                                  <span className="cal-event-label">
                                    {headingLabel}
                                  </span>
                                  <span className={`status-dot ${ev.status}`} />
                                </div>
                                {timeLabel && (
                                  <div className="cal-event-time">
                                    {timeLabel}
                                  </div>
                                )}
                                <div className="cal-event-title">{ev.title}</div>
                              </button>
                            );
                          })}

                          {remainingCount > 0 && (
                            <button
                              type="button"
                              className="more-events-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDayListDate(cell.dateStr);
                              }}
                            >
                              +{remainingCount} more
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="tasks-section" aria-label="Tasks list">
              <div className="tasks-header">
                <div className="tasks-header-top">
                  <div className="tasks-title-block">
                    <h2>All Tasks</h2>
                    <span className="tasks-count-label">
                      {filteredListEvents.length} of {events.length} shown
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={openAddTaskFromList}
                  >
                    <PlusIcon size={15} />
                    Add Task
                  </button>
                </div>

                <div className="tasks-filters-stack">
                  <div className="filter-group-row">
                    <span className="filter-group-label">Status</span>
                    <div className="status-filters" role="group" aria-label="Filter tasks by status">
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
                          <span className="filter-count">{statusCounts[st.value]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="filter-group-row">
                    <span className="filter-group-label">Type</span>
                    <div className="status-filters" role="group" aria-label="Filter tasks by type">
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
                          <span className={`legend-swatch ${tp.value.toLowerCase()}`} />
                          {tp.label}
                          <span className="filter-count">{typeCounts[tp.value]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {events.length === 0 ? (
                <div className="tasks-empty">
                  No tasks scheduled yet. Click &ldquo;+ Add Task&rdquo; or any date in the calendar above to add one.
                </div>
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
                    const isUpdating = updatingStatusId === ev.id;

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
                          <div className="task-status-select-wrap">
                            <span className={`status-dot ${ev.status}`} />
                            <select
                              className="task-status-select"
                              aria-label={`Status for ${ev.title}`}
                              value={ev.status}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleInlineStatusChange(ev, e.target.value)
                              }
                            >
                              {EVENT_STATUSES.map((st) => (
                                <option key={st.value} value={st.value}>
                                  {st.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="task-row-actions">
                            <button
                              type="button"
                              className="btn-icon task-action-edit"
                              title="Edit task"
                              aria-label={`Edit ${ev.title}`}
                              onClick={() => openEditEvent(ev)}
                            >
                              <EditIcon size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon task-action-delete"
                              title="Delete task"
                              aria-label={`Delete ${ev.title}`}
                              onClick={() => setPendingDeleteEvent(ev)}
                            >
                              <TrashIcon size={15} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="campaigns-section" aria-label="Campaigns list">
              <div className="campaigns-section-head">
                <div className="tasks-title-block">
                  <h2>Campaigns</h2>
                  <span className="tasks-count-label">
                    {campaigns.length} {campaigns.length === 1 ? 'ad' : 'ads'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCampaignModalState({ mode: 'add' })}
                >
                  <PlusIcon size={15} />
                  Add Campaign
                </button>
              </div>

              {campaigns.length === 0 ? (
                <div className="ad-empty-card">
                  No campaigns yet. Click &ldquo;+ Add Campaign&rdquo; to add ad
                  title, objective, audience, CTA, budget, and duration.
                </div>
              ) : (
                <div className="campaigns-grid">
                  {campaigns.map((camp, index) => {
                    const isUpdating = updatingCampaignId === camp.id;
                    const safeHref =
                      camp.link && /^https?:\/\//i.test(camp.link)
                        ? camp.link
                        : camp.link && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(camp.link)
                          ? `https://${camp.link}`
                          : null;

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
                                aria-label="Open campaign link"
                              >
                                <ExternalLinkIcon size={13} />
                              </a>
                            )}
                          </div>

                          <div className="ad-card-controls">
                            <div className="task-status-select-wrap ad-status-wrap">
                              <span className={`campaign-dot ${camp.status}`} />
                              <select
                                className="task-status-select"
                                aria-label={`Status for ${camp.title}`}
                                value={camp.status}
                                disabled={isUpdating}
                                onChange={(e) =>
                                  handleInlineCampaignStatus(camp, e.target.value)
                                }
                              >
                                {CAMPAIGN_STATUSES.map((st) => (
                                  <option key={st.value} value={st.value}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              className="btn-icon ad-icon-btn task-action-edit"
                              title="Edit campaign"
                              aria-label={`Edit ${camp.title}`}
                              onClick={() =>
                                setCampaignModalState({
                                  mode: 'edit',
                                  campaign: camp,
                                })
                              }
                            >
                              <EditIcon size={14} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon ad-icon-btn task-action-delete"
                              title="Delete campaign"
                              aria-label={`Delete ${camp.title}`}
                              onClick={() => setPendingDeleteCampaign(camp)}
                            >
                              <TrashIcon size={14} />
                            </button>
                          </div>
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
                                {camp.startDate ? formatDisplayDate(camp.startDate) : '—'}
                                {' – '}
                                {camp.endDate ? formatDisplayDate(camp.endDate) : '—'}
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
          </>
        )}
      </main>

      {showEditClient && client && (
        <ClientModal
          initialClient={client}
          onSave={handleUpdateClient}
          onClose={() => setShowEditClient(false)}
        />
      )}

      {showRenewClient && client && (
        <RenewClientModal
          client={client}
          onRenew={handleRenewClient}
          onClose={() => setShowRenewClient(false)}
        />
      )}

      {showDeleteClient && client && (
        <ConfirmModal
          title="Delete Client"
          message={`Are you sure you want to delete "${client.name}" and all ${events.length} event(s)? This cannot be undone.`}
          confirmLabel="Delete Client"
          loading={deletingClient}
          onConfirm={handleDeleteClient}
          onCancel={() => setShowDeleteClient(false)}
        />
      )}

      {eventModalState && client && (
        <EventModal
          key={
            eventModalState.mode === 'edit'
              ? `edit-${eventModalState.event.id}`
              : `add-${eventModalState.date || 'new'}`
          }
          initialEvent={
            eventModalState.mode === 'edit' ? eventModalState.event : null
          }
          defaultDate={eventModalState.date || ''}
          clientRange={{
            startDate: client.startDate,
            endDate: client.endDate,
          }}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onAddAnother={(dateStr) => openAddEvent(dateStr)}
          onClose={() => setEventModalState(null)}
        />
      )}

      {dayListDate && (
        <DayEventsModal
          dateStr={dayListDate}
          events={eventsByDate[dayListDate] || []}
          todayStr={todayStr}
          onSelectEvent={openEditEvent}
          onAddEvent={openAddEvent}
          onClose={() => setDayListDate(null)}
        />
      )}

      {pendingDeleteEvent && (
        <ConfirmModal
          title="Delete Task"
          message={`Are you sure you want to delete "${pendingDeleteEvent.title}"? This cannot be undone.`}
          confirmLabel="Delete Task"
          loading={deletingListEvent}
          onConfirm={handleConfirmListDelete}
          onCancel={() => setPendingDeleteEvent(null)}
        />
      )}

      {campaignModalState && (
        <CampaignModal
          initialCampaign={
            campaignModalState.mode === 'edit'
              ? campaignModalState.campaign
              : null
          }
          onSave={handleSaveCampaign}
          onDelete={handleDeleteCampaignFromModal}
          onClose={() => setCampaignModalState(null)}
        />
      )}

      {pendingDeleteCampaign && (
        <ConfirmModal
          title="Delete Campaign"
          message={`Are you sure you want to delete "${pendingDeleteCampaign.title}"? This cannot be undone.`}
          confirmLabel="Delete Campaign"
          loading={deletingCampaign}
          onConfirm={handleConfirmListDeleteCampaign}
          onCancel={() => setPendingDeleteCampaign(null)}
        />
      )}
    </div>
  );
}
