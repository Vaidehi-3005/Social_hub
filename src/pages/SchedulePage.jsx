import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createCampaign,
  createEvent,
  deleteCampaign,
  deleteEvent,
  fetchCampaigns,
  fetchClientById,
  updateCampaign,
  updateEvent,
} from '../api';
import { extractErrorMessage } from '../api/client';
import CampaignDayBanner from '../components/CampaignDayBanner';
import CampaignModal from '../components/CampaignModal';
import ConfirmModal from '../components/ConfirmModal';
import EventModal from '../components/EventModal';
import ExcelImportModal from '../components/ExcelImportModal';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CloseIcon,
  EditIcon,
  ExternalLinkIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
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

function sortEvents(events = []) {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const tA = a.time || '99:99';
    const tB = b.time || '99:99';
    if (tA !== tB) return tA < tB ? -1 : 1;
    return a.id - b.id;
  });
}

function getSafeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function computeTargetsProgress(events = []) {
  let reelsPosted = 0;
  let postsPosted = 0;

  for (const ev of events) {
    if (ev.status !== 'POSTED') continue;
    if (ev.type === 'REEL') reelsPosted += 1;
    else if (ev.type === 'POST' || ev.type === 'CAROUSEL') postsPosted += 1;
  }

  return { reelsPosted, postsPosted };
}

export default function SchedulePage({ onNotify, embedded = false }) {
  const { id } = useParams();

  const [client, setClient] = useState(null);
  const [events, setEvents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const todayStr = useMemo(() => getTodayStr(), []);
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());

  const [eventModalState, setEventModalState] = useState(null);
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [campaignModalState, setCampaignModalState] = useState(null);
  const [updatingCampaignId, setUpdatingCampaignId] = useState(null);
  const [pendingDeleteCampaign, setPendingDeleteCampaign] = useState(null);
  const [deletingCampaign, setDeletingCampaign] = useState(false);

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
        const defaultSelected = isDateInRange(
          todayStr,
          data.startDate,
          data.endDate
        )
          ? todayStr
          : data.startDate;
        setSelectedDate(defaultSelected);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setClient(null);
        setEvents([]);
        setCampaigns([]);
        setError(extractErrorMessage(err, 'Failed to load schedule.'));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, todayStr]);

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

  const selectedDayCampaigns = useMemo(
    () =>
      getCampaignsForDate(campaigns, selectedDate, {
        isToday: selectedDate === todayStr,
      }),
    [campaigns, selectedDate, todayStr]
  );

  const pendingOnSelectedDay = useMemo(
    () => selectedDayEvents.filter((ev) => ev.status !== 'POSTED').length,
    [selectedDayEvents]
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

  const progress = useMemo(() => computeTargetsProgress(events), [events]);

  function handleSelectDate(cell) {
    if (!client) return;
    if (!isDateInRange(cell.dateStr, client.startDate, client.endDate)) return;
    setSelectedDate(cell.dateStr);
  }

  function handleJumpToday() {
    if (!isTodayInRange) return;
    setSelectedDate(todayStr);
  }

  function openAddEvent(dateStr = selectedDate) {
    const safeDate =
      client && isDateInRange(dateStr, client.startDate, client.endDate)
        ? dateStr
        : client?.startDate || todayStr;
    setEventModalState({ mode: 'add', date: safeDate });
  }

  function openAddTaskFromList() {
    const defaultDate =
      client && isDateInRange(todayStr, client.startDate, client.endDate)
        ? todayStr
        : client?.startDate || todayStr;
    openAddEvent(defaultDate);
  }

  function openEditEvent(event) {
    setEventModalState({ mode: 'edit', event });
  }

  async function handleSaveEvent(payload) {
    if (eventModalState?.mode === 'edit') {
      const updated = await updateEvent(eventModalState.event.id, payload);
      setEvents((prev) =>
        sortEvents(prev.map((ev) => (ev.id === updated.id ? updated : ev)))
      );
      setSelectedDate(updated.date);
      onNotify?.('Task updated', 'success');
    } else {
      const created = await createEvent(client.id, payload);
      setEvents((prev) => sortEvents([...prev, created]));
      setSelectedDate(created.date);
      onNotify?.('Task added', 'success');
    }
    setEventModalState(null);
  }

  function handleExcelImported(result, skippedCount = 0) {
    const createdEvents = Array.isArray(result?.events) ? result.events : [];
    if (createdEvents.length > 0) {
      setEvents((prev) => sortEvents([...prev, ...createdEvents]));
      setSelectedDate(createdEvents[0].date);
    }
    setExcelImportOpen(false);
    const count = result?.insertedCount ?? createdEvents.length;
    const skippedNote =
      skippedCount > 0 ? ` (${skippedCount} skipped)` : '';
    onNotify?.(
      `Imported ${count} ${count === 1 ? 'event' : 'events'}${skippedNote}`,
      'success'
    );
  }

  async function handleDeleteFromModal(eventId) {
    await deleteEvent(eventId);
    setEvents((prev) => prev.filter((ev) => ev.id !== eventId));
    setEventModalState(null);
    onNotify?.('Task deleted', 'success');
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteEvent) return;
    setDeletingEvent(true);
    try {
      await deleteEvent(pendingDeleteEvent.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== pendingDeleteEvent.id));
      setPendingDeleteEvent(null);
      onNotify?.('Task deleted', 'success');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setDeletingEvent(false);
    }
  }

  async function handleInlineStatusChange(ev, nextStatus) {
    if (ev.status === nextStatus) return;
    setUpdatingId(ev.id);
    try {
      const updated = await updateEvent(ev.id, { status: nextStatus });
      setEvents((prev) =>
        sortEvents(prev.map((item) => (item.id === updated.id ? updated : item)))
      );
      onNotify?.(
        `Status: ${STATUS_LABELS[nextStatus] || nextStatus}`,
        'success'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update status.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleTogglePosted(ev) {
    const nextStatus = ev.status === 'POSTED' ? 'NOT_STARTED' : 'POSTED';
    await handleInlineStatusChange(ev, nextStatus);
  }

  async function handleSaveCampaign(payload) {
    if (campaignModalState?.mode === 'edit') {
      const updated = await updateCampaign(
        campaignModalState.campaign.id,
        payload
      );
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

  const content = (
    <>
      {embedded && (
        <div className="schedule-embedded-back">
          <Link to="/socialhubamsadmin/clients" className="back-link">
            <ArrowLeftIcon size={14} />
            Back to Clients
          </Link>
        </div>
      )}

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
          <span>Loading schedule...</span>
        </div>
      ) : !client ? (
        <div className="empty-state">
          <h2>Client not found</h2>
          <p>This client may have been deleted or the link is invalid.</p>
          <Link
            to={embedded ? '/socialhubamsadmin/clients' : '/'}
            className="btn btn-primary"
          >
            {embedded ? 'Back to Clients' : 'Back to Home'}
          </Link>
        </div>
      ) : (
          <>
            <div className="schedule-page-head">
              <div className="schedule-client-meta">
                <div className="calendar-title-row">
                  <h1>{client.name}</h1>
                  <span className="client-type-badge">
                    {client.businessType}
                  </span>
                </div>
                <div className="client-card-dates">
                  <CalendarIcon size={14} />
                  <span>{formatDateRange(client.startDate, client.endDate)}</span>
                </div>
              </div>

              <div className="schedule-summary-pills">
                <div className="schedule-kpi-pill">
                  <span className="legend-swatch reel" />
                  <span>Reels</span>
                  <strong>
                    {progress.reelsPosted}/{client.reelsTarget}
                  </strong>
                </div>
                <div className="schedule-kpi-pill">
                  <span className="legend-swatch post" />
                  <span>Posts</span>
                  <strong>
                    {progress.postsPosted}/{client.postsTarget}
                  </strong>
                </div>
              </div>
            </div>

            <section
              className="schedule-split-card"
              aria-label="Schedule split calendar"
            >
              {/* Left: Single continuous date-range mini calendar */}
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

                <div
                  className="schedule-mini-grid"
                  role="grid"
                  aria-label={formatDateRange(client.startDate, client.endDate)}
                >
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
                    const dayEvents = inRange
                      ? eventsByDate[cell.dateStr] || []
                      : [];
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
                      showMonthTag ? 'has-month-tag' : '',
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
                        aria-label={`${formatDayDateShort(cell.dateStr)}${dayEvents.length ? `, ${dayEvents.length} task${dayEvents.length > 1 ? 's' : ''}` : ''}${hoverTooltip ? `. ${hoverTooltip}` : ''}`}
                        title={hoverTooltip || undefined}
                        data-ad-tip={shortTooltip || undefined}
                        className={classes}
                        disabled={!inRange}
                        onClick={() => handleSelectDate(cell)}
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
                    {events.length} {events.length === 1 ? 'task' : 'tasks'} in
                    plan
                  </span>
                  {isTodayInRange && selectedDate !== todayStr && (
                    <button
                      type="button"
                      className="schedule-today-link"
                      onClick={handleJumpToday}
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

              {/* Right: Selected Day Panel */}
              <div className="schedule-day-panel">
                <div className="schedule-day-header">
                  <div className="schedule-day-heading">
                    <h2>{formatDayDateShort(selectedDate)}</h2>
                    <span className="schedule-day-count">
                      {selectedDayEvents.length}{' '}
                      {selectedDayEvents.length === 1 ? 'task' : 'tasks'}
                    </span>
                    {selectedDate === todayStr && (
                      <span className="schedule-today-badge">Today</span>
                    )}
                    {selectedDayEvents.length > 0 &&
                      pendingOnSelectedDay === 0 && (
                        <span className="schedule-all-done-badge">
                          All posted
                        </span>
                      )}
                  </div>

                  <div className="schedule-header-actions">
                    <button
                      type="button"
                      className="btn btn-excel schedule-add-btn"
                      onClick={() => setExcelImportOpen(true)}
                    >
                      <UploadIcon size={14} />
                      Upload Excel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary schedule-add-btn"
                      onClick={() => openAddEvent(selectedDate)}
                    >
                      <PlusIcon size={14} />
                      Add Event
                    </button>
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
                      No tasks scheduled for{' '}
                      <strong>{formatDayDateShort(selectedDate)}</strong>.
                    </p>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => openAddEvent(selectedDate)}
                    >
                      <PlusIcon size={14} />
                      Add Task
                    </button>
                  </div>
                ) : (
                  <div className="schedule-task-list">
                    {selectedDayEvents.map((ev) => {
                      const headingLabel = getEventCardHeading(ev);
                      const timeLabel = formatTime12h(ev.time);
                      const overdue = isEventOverdue(ev, todayStr);
                      const isPosted = ev.status === 'POSTED';
                      const isUpdating = updatingId === ev.id;
                      const safeHref = getSafeExternalUrl(ev.link);

                      return (
                        <div
                          key={ev.id}
                          className={`schedule-task-item type-${ev.type} ${isPosted ? 'is-posted' : ''} ${isUpdating ? 'is-updating' : ''}`}
                        >
                          <label
                            className="schedule-check-wrap"
                            title={
                              isPosted
                                ? 'Uncheck to reopen'
                                : 'Check to mark as Posted'
                            }
                          >
                            <input
                              type="checkbox"
                              className="schedule-checkbox"
                              checked={isPosted}
                              disabled={isUpdating}
                              onChange={() => handleTogglePosted(ev)}
                            />
                          </label>

                          <button
                            type="button"
                            className="schedule-task-body"
                            onClick={() => openEditEvent(ev)}
                          >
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

                            <div className="schedule-task-title">
                              {ev.title}
                            </div>

                            {ev.concept && (
                              <div className="schedule-task-concept">
                                <span className="concept-label">Concept:</span>{' '}
                                {ev.concept}
                              </div>
                            )}

                            {ev.notes && (
                              <div className="schedule-task-notes">
                                {ev.notes}
                              </div>
                            )}
                          </button>

                          <div className="schedule-task-controls">
                            <div className="task-status-select-wrap schedule-status-wrap">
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

                            <div className="schedule-item-actions">
                              {safeHref && (
                                <a
                                  href={safeHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-icon schedule-icon-btn"
                                  title="Open link"
                                  aria-label={`Open link for ${ev.title}`}
                                >
                                  <ExternalLinkIcon size={14} />
                                </a>
                              )}
                              <button
                                type="button"
                                className="btn-icon schedule-icon-btn task-action-edit"
                                title="Edit task"
                                aria-label={`Edit ${ev.title}`}
                                onClick={() => openEditEvent(ev)}
                              >
                                <EditIcon size={14} />
                              </button>
                              <button
                                type="button"
                                className="btn-icon schedule-icon-btn task-action-delete"
                                title="Delete task"
                                aria-label={`Delete ${ev.title}`}
                                onClick={() => setPendingDeleteEvent(ev)}
                              >
                                <TrashIcon size={14} />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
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
                  <div className="schedule-header-actions">
                    <button
                      type="button"
                      className="btn btn-excel"
                      onClick={() => setExcelImportOpen(true)}
                    >
                      <UploadIcon size={15} />
                      Upload Excel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={openAddTaskFromList}
                    >
                      <PlusIcon size={15} />
                      Add Event
                    </button>
                  </div>
                </div>

                <div className="tasks-filters-stack">
                  <div className="filter-group-row">
                    <span className="filter-group-label">Status</span>
                    <div
                      className="status-filters"
                      role="group"
                      aria-label="Filter tasks by status"
                    >
                      <button
                        type="button"
                        className={`filter-pill ${statusFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => setStatusFilter('ALL')}
                      >
                        All{' '}
                        <span className="filter-count">{statusCounts.ALL}</span>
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
                    <div
                      className="status-filters"
                      role="group"
                      aria-label="Filter tasks by type"
                    >
                      <button
                        type="button"
                        className={`filter-pill ${typeFilter === 'ALL' ? 'active' : ''}`}
                        onClick={() => setTypeFilter('ALL')}
                      >
                        All{' '}
                        <span className="filter-count">{typeCounts.ALL}</span>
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
                <div className="tasks-empty">
                  No tasks scheduled yet. Click &ldquo;+ Add Task&rdquo; or any
                  date in the calendar above to add one.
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
                    const isUpdating = updatingId === ev.id;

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
                              <div className="ad-field-value">
                                {camp.objective}
                              </div>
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
                              <div className="ad-field-label">
                                Creative and CTA
                              </div>
                              <div className="ad-field-value">{camp.cta}</div>
                            </div>
                          )}

                          {budgetDisplay && (
                            <div className="ad-field-block">
                              <div className="ad-field-label">
                                Starting budget
                              </div>
                              <div className="ad-field-value">
                                {budgetDisplay}
                              </div>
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
          </>
        )}
    </>
  );

  const modals = (
    <>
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
          onDelete={handleDeleteFromModal}
          onAddAnother={(dateStr) => openAddEvent(dateStr)}
          onClose={() => setEventModalState(null)}
        />
      )}

      {excelImportOpen && client && (
        <ExcelImportModal
          client={client}
          onImported={handleExcelImported}
          onClose={() => setExcelImportOpen(false)}
        />
      )}

      {pendingDeleteEvent && (
        <ConfirmModal
          title="Delete Task"
          message={`Are you sure you want to delete "${pendingDeleteEvent.title}"? This cannot be undone.`}
          confirmLabel="Delete Task"
          loading={deletingEvent}
          onConfirm={handleConfirmDelete}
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
    </>
  );

  if (embedded) {
    return (
      <div className="admin-page schedule-embedded-page">
        {content}
        {modals}
      </div>
    );
  }

  return (
    <div className="app-shell schedule-standalone-shell">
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

      <main className="page-container">{content}</main>
      {modals}
    </div>
  );
}
