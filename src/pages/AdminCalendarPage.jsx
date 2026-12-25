import { useEffect, useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  createEvent,
  deleteEvent,
  fetchAdminCampaigns,
  fetchAdminEvents,
  fetchClients,
  updateEvent,
} from '../api';
import { extractErrorMessage } from '../api/client';
import CampaignDayBanner from '../components/CampaignDayBanner';
import ConfirmModal from '../components/ConfirmModal';
import EventModal from '../components/EventModal';
import Modal from '../components/Modal';
import {
  CalendarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  ExternalLinkIcon,
  PlusIcon,
  TrashIcon,
} from '../components/Icons';
import {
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
  buildMonthGrid,
  formatDayDateShort,
  formatDisplayDate,
  formatTime12h,
  getMonthLabel,
  getTodayStr,
  isDateInRange,
  isEventOverdue,
  parseDateParts,
  shiftMonth,
} from '../utils/dateUtils';

const SHORT_WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const TYPE_LEGEND = [
  { key: 'REEL', label: 'Reel', className: 'reel' },
  { key: 'CAROUSEL', label: 'Carousel', className: 'carousel' },
  { key: 'POST', label: 'Post', className: 'post' },
  { key: 'STORY', label: 'Story', className: 'story' },
  { key: 'OTHER', label: 'Other', className: 'other' },
];

function sortEvents(list = []) {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const tA = a.time || '99:99';
    const tB = b.time || '99:99';
    if (tA !== tB) return tA < tB ? -1 : 1;
    return a.id - b.id;
  });
}

function getMonthParam(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function getSafeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export default function AdminCalendarPage() {
  const { onNotify } = useOutletContext();
  const todayStr = useMemo(() => getTodayStr(), []);

  const [viewMonth, setViewMonth] = useState(() => {
    const t = parseDateParts(getTodayStr());
    return { year: t.year, monthIndex: t.monthIndex };
  });
  const [selectedDate, setSelectedDate] = useState(() => getTodayStr());
  const [clientFilter, setClientFilter] = useState('');
  const [todoMode, setTodoMode] = useState('PENDING'); // PENDING | ALL | POSTED
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [clients, setClients] = useState([]);
  const [events, setEvents] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const [pickClientModal, setPickClientModal] = useState(null); // { date }
  const [pickedClientId, setPickedClientId] = useState('');
  const [eventModalState, setEventModalState] = useState(null); // { mode, date, client, event }
  const [pendingDeleteEvent, setPendingDeleteEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(false);

  const monthParam = useMemo(
    () => getMonthParam(viewMonth.year, viewMonth.monthIndex),
    [viewMonth.year, viewMonth.monthIndex]
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchClients(),
      fetchAdminEvents({
        month: monthParam,
        clientId: clientFilter || undefined,
      }),
      fetchAdminCampaigns({
        clientId: clientFilter || undefined,
      }).catch(() => []),
    ])
      .then(([clientList, eventList, campaignList]) => {
        if (!active) return;
        setClients(Array.isArray(clientList) ? clientList : []);
        setEvents(sortEvents(Array.isArray(eventList) ? eventList : []));
        setCampaigns(Array.isArray(campaignList) ? campaignList : []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(extractErrorMessage(err, 'Failed to load overall calendar.'));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [monthParam, clientFilter]);

  const clientMap = useMemo(() => {
    const map = {};
    for (const c of clients) {
      map[c.id] = c;
    }
    return map;
  }, [clients]);

  const monthCells = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.monthIndex),
    [viewMonth.year, viewMonth.monthIndex]
  );

  const eventsByDate = useMemo(() => {
    const map = {};
    for (const ev of events) {
      if (!map[ev.date]) map[ev.date] = [];
      map[ev.date].push(ev);
    }
    return map;
  }, [events]);

  const selectedDayEvents = useMemo(
    () => eventsByDate[selectedDate] || [],
    [eventsByDate, selectedDate]
  );

  const campaignDateMap = useMemo(
    () =>
      buildCampaignDateMap(
        campaigns,
        monthCells.map((c) => c.dateStr),
        todayStr
      ),
    [campaigns, monthCells, todayStr]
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

  const pendingOnSelectedDay = useMemo(
    () => selectedDayEvents.filter((ev) => ev.status !== 'POSTED').length,
    [selectedDayEvents]
  );

  const monthCounts = useMemo(() => {
    let pending = 0;
    let posted = 0;
    let overdue = 0;
    for (const ev of events) {
      if (ev.status === 'POSTED') posted += 1;
      else pending += 1;
      if (isEventOverdue(ev, todayStr)) overdue += 1;
    }
    return { total: events.length, pending, posted, overdue };
  }, [events, todayStr]);

  const filteredMonthTodo = useMemo(() => {
    return events.filter((ev) => {
      const matchTodo =
        todoMode === 'ALL'
          ? true
          : todoMode === 'POSTED'
            ? ev.status === 'POSTED'
            : ev.status !== 'POSTED';
      const matchType = typeFilter === 'ALL' || ev.type === typeFilter;
      return matchTodo && matchType;
    });
  }, [events, todoMode, typeFilter]);

  function handleShiftMonth(delta) {
    setViewMonth((prev) => shiftMonth(prev.year, prev.monthIndex, delta));
  }

  function handleJumpToday() {
    const t = parseDateParts(todayStr);
    setViewMonth({ year: t.year, monthIndex: t.monthIndex });
    setSelectedDate(todayStr);
  }

  function handleSelectDate(cell) {
    setSelectedDate(cell.dateStr);
    if (!cell.isCurrentMonth) {
      const parts = parseDateParts(cell.dateStr);
      setViewMonth({ year: parts.year, monthIndex: parts.monthIndex });
    }
  }

  function openAddTask(dateStr = selectedDate) {
    if (clients.length === 0) {
      onNotify?.('Add a client first before creating tasks.', 'info');
      return;
    }
    if (clientFilter && clientMap[clientFilter]) {
      const targetClient = clientMap[clientFilter];
      const safeDate = isDateInRange(
        dateStr,
        targetClient.startDate,
        targetClient.endDate
      )
        ? dateStr
        : targetClient.startDate;
      setEventModalState({
        mode: 'add',
        date: safeDate,
        client: targetClient,
      });
      return;
    }
    setPickedClientId(String(clients[0].id));
    setPickClientModal({ date: dateStr });
  }

  function handleConfirmPickClient(e) {
    e.preventDefault();
    const targetClient = clientMap[Number(pickedClientId)];
    if (!targetClient) return;
    const requestedDate = pickClientModal?.date || selectedDate;
    const safeDate = isDateInRange(
      requestedDate,
      targetClient.startDate,
      targetClient.endDate
    )
      ? requestedDate
      : targetClient.startDate;
    setPickClientModal(null);
    setEventModalState({
      mode: 'add',
      date: safeDate,
      client: targetClient,
    });
  }

  function openEditEvent(ev) {
    const targetClient = clientMap[ev.clientId] || {
      id: ev.clientId,
      name: ev.clientName,
      startDate: ev.clientStartDate,
      endDate: ev.clientEndDate,
    };
    setEventModalState({
      mode: 'edit',
      event: ev,
      client: targetClient,
    });
  }

  async function handleSaveEvent(payload) {
    if (eventModalState?.mode === 'edit') {
      const updated = await updateEvent(eventModalState.event.id, payload);
      const enriched = {
        ...eventModalState.event,
        ...updated,
      };
      setEvents((prev) =>
        sortEvents(prev.map((item) => (item.id === updated.id ? enriched : item)))
      );
      setSelectedDate(updated.date);
      onNotify?.('Task updated', 'success');
    } else {
      const targetClient = eventModalState.client;
      const created = await createEvent(targetClient.id, payload);
      const createdMonth = created.date.slice(0, 7);
      if (createdMonth === monthParam) {
        setEvents((prev) =>
          sortEvents([
            ...prev,
            {
              ...created,
              clientName: targetClient.name,
              clientBusinessType: targetClient.businessType,
              clientStartDate: targetClient.startDate,
              clientEndDate: targetClient.endDate,
            },
          ])
        );
      } else {
        const parts = parseDateParts(created.date);
        setViewMonth({ year: parts.year, monthIndex: parts.monthIndex });
      }
      setSelectedDate(created.date);
      onNotify?.(`Task added for ${targetClient.name}`, 'success');
    }
    setEventModalState(null);
  }

  async function handleDeleteFromModal(eventId) {
    await deleteEvent(eventId);
    setEvents((prev) => prev.filter((item) => item.id !== eventId));
    setEventModalState(null);
    onNotify?.('Task deleted', 'success');
  }

  async function handleConfirmDelete() {
    if (!pendingDeleteEvent) return;
    setDeletingEvent(true);
    try {
      await deleteEvent(pendingDeleteEvent.id);
      setEvents((prev) =>
        prev.filter((item) => item.id !== pendingDeleteEvent.id)
      );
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
        sortEvents(
          prev.map((item) =>
            item.id === updated.id ? { ...item, ...updated } : item
          )
        )
      );
      onNotify?.(
        `${ev.clientName}: ${STATUS_LABELS[nextStatus] || nextStatus}`,
        'success'
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update task status.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleTogglePosted(ev) {
    const nextStatus = ev.status === 'POSTED' ? 'NOT_STARTED' : 'POSTED';
    await handleInlineStatusChange(ev, nextStatus);
  }

  function renderTaskCard(ev, { showDate = false } = {}) {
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
              ? 'Uncheck to mark pending again'
              : 'Tick to mark as Posted across admin & client page'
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
            <span className="admin-client-pill">{ev.clientName}</span>
            <span className={`schedule-type-label type-${ev.type}`}>
              {headingLabel}
            </span>
            {showDate && (
              <>
                <span className="schedule-meta-sep" aria-hidden="true">
                  •
                </span>
                <span className="schedule-task-time">
                  {formatDisplayDate(ev.date)}
                </span>
              </>
            )}
            {timeLabel && (
              <>
                <span className="schedule-meta-sep" aria-hidden="true">
                  •
                </span>
                <span className="schedule-task-time">{timeLabel}</span>
              </>
            )}
            {overdue && <span className="schedule-overdue-pill">Overdue</span>}
          </div>

          <div className="schedule-task-title">{ev.title}</div>
          {ev.concept && (
            <div className="schedule-task-concept">
              <span className="concept-label">Concept:</span> {ev.concept}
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
              onChange={(e) => handleInlineStatusChange(ev, e.target.value)}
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
  }

  return (
    <div className="admin-page">
      <div className="admin-clients-toolbar">
        <select
          className="form-select admin-client-filter"
          aria-label="Filter by client"
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
        >
          <option value="">All Clients ({clients.length})</option>
          {clients.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-primary"
          onClick={() => openAddTask(selectedDate)}
        >
          <PlusIcon size={15} />
          Add Task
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
          <span>Loading calendar...</span>
        </div>
      ) : (
        <>
          <section
            className="schedule-split-card"
            aria-label="Overall monthly calendar"
          >
            <aside className="schedule-mini-cal">
              <div className="schedule-cal-nav">
                <button
                  type="button"
                  className="btn-icon schedule-nav-btn"
                  onClick={() => handleShiftMonth(-1)}
                  aria-label="Previous month"
                >
                  <ChevronLeftIcon size={16} />
                </button>

                <span className="schedule-cal-month">
                  {getMonthLabel(viewMonth.year, viewMonth.monthIndex)}
                </span>

                <button
                  type="button"
                  className="btn-icon schedule-nav-btn"
                  onClick={() => handleShiftMonth(1)}
                  aria-label="Next month"
                >
                  <ChevronRightIcon size={16} />
                </button>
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
                aria-label={getMonthLabel(viewMonth.year, viewMonth.monthIndex)}
              >
                {monthCells.map((cell) => {
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.dateStr === todayStr;
                  const dayEvents = cell.isCurrentMonth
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
                    ? buildCampaignHoverTitle(dayCampaigns, {
                        includeClient: true,
                      })
                    : '';
                  const shortTooltip = hasCampaign
                    ? dayCampaigns
                        .map((d) =>
                          d.campaign.clientName
                            ? `${d.campaign.clientName}: ${d.campaign.title}`
                            : d.campaign.title
                        )
                        .join(' • ')
                    : '';

                  const classes = [
                    'schedule-day-btn',
                    !cell.isCurrentMonth ? 'outside-month' : '',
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
                      onClick={() => handleSelectDate(cell)}
                    >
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
                  {monthCounts.pending} pending this month
                </span>
                <button
                  type="button"
                  className="schedule-today-link"
                  onClick={handleJumpToday}
                >
                  Today
                </button>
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

                <button
                  type="button"
                  className="btn btn-primary schedule-add-btn"
                  onClick={() => openAddTask(selectedDate)}
                >
                  <PlusIcon size={14} />
                  Add
                </button>
              </div>

              <div className="schedule-day-divider" />

              <CampaignDayBanner
                entries={selectedDayCampaigns}
                includeClient
              />

              {selectedDayEvents.length === 0 ? (
                <div className="schedule-empty-day">
                  <div className="schedule-empty-icon">
                    <CalendarIcon size={20} />
                  </div>
                  <p>
                    No tasks scheduled across clients for{' '}
                    <strong>{formatDayDateShort(selectedDate)}</strong>.
                  </p>
                  {clients.length === 0 ? (
                    <Link
                      to="/socialhubamsadmin/clients"
                      className="btn btn-secondary"
                    >
                      Go to Clients
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => openAddTask(selectedDate)}
                    >
                      <PlusIcon size={14} />
                      Add Task
                    </button>
                  )}
                </div>
              ) : (
                <div className="schedule-task-list">
                  {selectedDayEvents.map((ev) =>
                    renderTaskCard(ev, { showDate: false })
                  )}
                </div>
              )}
            </div>
          </section>

          <section className="tasks-section" aria-label="Month To-Do list">
            <div className="tasks-header">
              <div className="tasks-header-top">
                <div className="tasks-title-block">
                  <h2>
                    {getMonthLabel(viewMonth.year, viewMonth.monthIndex)} To-Do
                    List
                  </h2>
                  <span className="tasks-count-label">
                    {filteredMonthTodo.length} of {events.length} shown
                  </span>
                </div>

                <div className="status-filters" role="group" aria-label="Show status">
                  {[
                    { key: 'PENDING', label: `Pending (${monthCounts.pending})` },
                    { key: 'POSTED', label: `Posted (${monthCounts.posted})` },
                    { key: 'ALL', label: `All (${monthCounts.total})` },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      className={`filter-pill ${todoMode === item.key ? 'active' : ''}`}
                      onClick={() => setTodoMode(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="filter-group-row">
                <span className="filter-group-label">Type</span>
                <div className="status-filters" role="group" aria-label="Filter by type">
                  <button
                    type="button"
                    className={`filter-pill ${typeFilter === 'ALL' ? 'active' : ''}`}
                    onClick={() => setTypeFilter('ALL')}
                  >
                    All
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
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {todayCampaigns.length > 0 && (
              <div style={{ padding: '14px 18px 0' }}>
                <CampaignDayBanner entries={todayCampaigns} includeClient />
              </div>
            )}

            {filteredMonthTodo.length === 0 ? (
              <div className="tasks-empty">
                {todoMode === 'PENDING' && events.length > 0
                  ? 'All tasks for this month are posted.'
                  : 'No tasks match the current filter for this month.'}
              </div>
            ) : (
              <div className="admin-todo-list-wrap">
                {filteredMonthTodo.map((ev) =>
                  renderTaskCard(ev, { showDate: true })
                )}
              </div>
            )}
          </section>
        </>
      )}

      {pickClientModal && (
        <Modal
          title="Select Client"
          size="sm"
          onClose={() => setPickClientModal(null)}
          footer={
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setPickClientModal(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="pick-client-form"
                className="btn btn-primary"
              >
                Continue
              </button>
            </div>
          }
        >
          <form
            id="pick-client-form"
            onSubmit={handleConfirmPickClient}
            style={{ display: 'contents' }}
          >
            <div className="form-group">
              <label className="form-label" htmlFor="pick-client-select">
                Choose which client this task belongs to
              </label>
              <select
                id="pick-client-select"
                className="form-select"
                value={pickedClientId}
                onChange={(e) => setPickedClientId(e.target.value)}
              >
                {clients.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name} ({c.startDate} to {c.endDate})
                  </option>
                ))}
              </select>
            </div>
          </form>
        </Modal>
      )}

      {eventModalState && (
        <EventModal
          key={
            eventModalState.mode === 'edit'
              ? `admin-edit-${eventModalState.event.id}`
              : `admin-add-${eventModalState.client.id}-${eventModalState.date}`
          }
          initialEvent={
            eventModalState.mode === 'edit' ? eventModalState.event : null
          }
          defaultDate={eventModalState.date || ''}
          clientRange={{
            startDate: eventModalState.client.startDate,
            endDate: eventModalState.client.endDate,
          }}
          onSave={handleSaveEvent}
          onDelete={handleDeleteFromModal}
          onClose={() => setEventModalState(null)}
        />
      )}

      {pendingDeleteEvent && (
        <ConfirmModal
          title="Delete Task"
          message={`Delete "${pendingDeleteEvent.title}" for ${pendingDeleteEvent.clientName}? This cannot be undone.`}
          confirmLabel="Delete Task"
          loading={deletingEvent}
          onConfirm={handleConfirmDelete}
          onCancel={() => setPendingDeleteEvent(null)}
        />
      )}
    </div>
  );
}
