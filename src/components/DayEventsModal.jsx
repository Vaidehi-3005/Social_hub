import Modal from './Modal';
import { PlusIcon } from './Icons';
import { STATUS_LABELS, getEventCardHeading } from '../utils/constants';
import { formatDisplayDate, formatTime12h, isEventOverdue } from '../utils/dateUtils';

export default function DayEventsModal({
  dateStr,
  events,
  todayStr,
  onSelectEvent,
  onAddEvent,
  onClose,
}) {
  return (
    <Modal
      title={`Events — ${formatDisplayDate(dateStr)}`}
      onClose={onClose}
      footer={
        <div className="modal-footer split">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onAddEvent(dateStr)}
          >
            <PlusIcon size={15} />
            Add Event
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <div className="day-list">
        {events.map((ev) => {
          const overdue = isEventOverdue(ev, todayStr);
          const headingLabel = getEventCardHeading(ev);
          const formattedTime = formatTime12h(ev.time);

          return (
            <button
              key={ev.id}
              type="button"
              className={`day-list-item type-${ev.type} ${overdue ? 'overdue' : ''}`}
              onClick={() => onSelectEvent(ev)}
            >
              <div className="day-list-item-left">
                <div className="day-list-item-meta">
                  <span className={`type-tag type-${ev.type}`}>
                    {headingLabel}
                  </span>
                  {formattedTime && (
                    <span className="day-list-time">{formattedTime}</span>
                  )}
                  {overdue && (
                    <span style={{ color: '#dc2626', fontWeight: 600 }}>
                      Overdue
                    </span>
                  )}
                </div>
                <div className="day-list-item-title">{ev.title}</div>
                {ev.concept && (
                  <div className="day-list-item-concept">
                    <span className="concept-label">Concept:</span> {ev.concept}
                  </div>
                )}
              </div>
              <span className="status-badge">
                <span className={`status-dot ${ev.status}`} />
                {STATUS_LABELS[ev.status] || ev.status}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
