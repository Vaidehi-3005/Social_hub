import { useState } from 'react';
import Modal from './Modal';
import ConfirmModal from './ConfirmModal';
import { ExternalLinkIcon, PlusIcon, TrashIcon } from './Icons';
import { EVENT_STATUSES, EVENT_TYPES } from '../utils/constants';
import { extractErrorMessage } from '../api/client';

function getSafeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function validateEvent(values, clientRange) {
  const errors = {};
  if (!values.date) {
    errors.date = 'Date is required.';
  } else if (
    clientRange &&
    (values.date < clientRange.startDate || values.date > clientRange.endDate)
  ) {
    errors.date = `Date must be between ${clientRange.startDate} and ${clientRange.endDate}.`;
  }

  if (!values.type) {
    errors.type = 'Event type is required.';
  }

  if (values.type === 'OTHER' && !values.customName.trim()) {
    errors.customName = 'Custom name is required when type is Other.';
  }

  if (!values.title.trim()) {
    errors.title = 'Title is required.';
  }

  return errors;
}

export default function EventModal({
  initialEvent = null,
  defaultDate = '',
  clientRange,
  onSave,
  onDelete,
  onAddAnother,
  onClose,
}) {
  const isEditing = Boolean(initialEvent);
  const [values, setValues] = useState({
    date: initialEvent?.date || defaultDate || clientRange?.startDate || '',
    time: initialEvent?.time || '',
    type: initialEvent?.type || 'REEL',
    customName: initialEvent?.customName || '',
    title: initialEvent?.title || '',
    concept: initialEvent?.concept || '',
    notes: initialEvent?.notes || '',
    link: initialEvent?.link || '',
    status: initialEvent?.status || 'NOT_STARTED',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const safeHref = getSafeExternalUrl(values.link);

  function handleChange(field, value) {
    setValues((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'type' && value !== 'OTHER' ? { customName: '' } : {}),
    }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (serverError) setServerError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = validateEvent(values, clientRange);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      await onSave({
        date: values.date,
        time: values.time.trim() || null,
        type: values.type,
        customName: values.type === 'OTHER' ? values.customName.trim() : null,
        title: values.title.trim(),
        concept: values.concept.trim() || null,
        notes: values.notes.trim() || null,
        link: values.link.trim() || null,
        status: values.status,
      });
    } catch (err) {
      const apiFieldErrors = err?.response?.data?.errors;
      if (apiFieldErrors && typeof apiFieldErrors === 'object') {
        setFieldErrors(apiFieldErrors);
      }
      setServerError(extractErrorMessage(err, 'Failed to save event.'));
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setServerError('');
    try {
      await onDelete(initialEvent.id);
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to delete event.'));
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  return (
    <>
      <Modal
        title={isEditing ? 'Edit Event' : 'Add Event'}
        onClose={saving || deleting ? () => {} : onClose}
        footer={
          <div className={`modal-footer ${isEditing ? 'split' : ''}`}>
            {isEditing && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  onClick={() => setConfirmDeleteOpen(true)}
                  disabled={saving || deleting}
                >
                  <TrashIcon size={14} />
                  Delete
                </button>
                {onAddAnother && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onAddAnother(values.date)}
                    disabled={saving || deleting}
                    title="Add another event on this same date"
                  >
                    <PlusIcon size={14} />
                    Add another
                  </button>
                )}
              </div>
            )}
            <div className="modal-footer-right">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={saving || deleting}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="event-form"
                className="btn btn-primary"
                disabled={saving || deleting}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        }
      >
        <form id="event-form" onSubmit={handleSubmit} noValidate style={{ display: 'contents' }}>
          {serverError && <div className="form-alert">{serverError}</div>}

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="event-date">
                Date <span className="required-star">*</span>
              </label>
              <input
                id="event-date"
                type="date"
                min={clientRange?.startDate}
                max={clientRange?.endDate}
                className={`form-input ${fieldErrors.date ? 'invalid' : ''}`}
                value={values.date}
                onChange={(e) => handleChange('date', e.target.value)}
              />
              {fieldErrors.date && <span className="field-error">{fieldErrors.date}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="event-time">
                Time
              </label>
              <input
                id="event-time"
                type="time"
                className="form-input"
                value={values.time}
                onChange={(e) => handleChange('time', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="event-type">
                Type <span className="required-star">*</span>
              </label>
              <select
                id="event-type"
                className={`form-select ${fieldErrors.type ? 'invalid' : ''}`}
                value={values.type}
                onChange={(e) => handleChange('type', e.target.value)}
              >
                {EVENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
              {fieldErrors.type && <span className="field-error">{fieldErrors.type}</span>}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="event-status">
                Status
              </label>
              <select
                id="event-status"
                className="form-select"
                value={values.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {EVENT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {values.type === 'OTHER' && (
            <div className="form-group">
              <label className="form-label" htmlFor="event-custom-name">
                Custom name <span className="required-star">*</span>
              </label>
              <input
                id="event-custom-name"
                type="text"
                className={`form-input ${fieldErrors.customName ? 'invalid' : ''}`}
                placeholder="e.g. Shoot, Meeting, Script Review"
                value={values.customName}
                onChange={(e) => handleChange('customName', e.target.value)}
              />
              {fieldErrors.customName && (
                <span className="field-error">{fieldErrors.customName}</span>
              )}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="event-title">
              Title <span className="required-star">*</span>
            </label>
            <input
              id="event-title"
              type="text"
              className={`form-input ${fieldErrors.title ? 'invalid' : ''}`}
              placeholder="e.g. Who is AMS? Our story in 30 seconds"
              value={values.title}
              onChange={(e) => handleChange('title', e.target.value)}
              autoFocus
            />
            {fieldErrors.title && <span className="field-error">{fieldErrors.title}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="event-concept">
              Concept
            </label>
            <input
              id="event-concept"
              type="text"
              className="form-input"
              placeholder="e.g. Hook, angle, or visual concept"
              value={values.concept}
              onChange={(e) => handleChange('concept', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="event-notes">
              Notes / caption
            </label>
            <textarea
              id="event-notes"
              className="form-textarea"
              placeholder="Draft caption, shoot ideas, hashtags..."
              value={values.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="event-link">
              Link
            </label>
            <div className="link-row">
              <input
                id="event-link"
                type="text"
                className="form-input"
                placeholder="https://drive.google.com/... or Instagram URL"
                value={values.link}
                onChange={(e) => handleChange('link', e.target.value)}
              />
              {safeHref && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-open-btn"
                  title="Open link in new tab"
                  aria-label="Open link in new tab"
                >
                  <ExternalLinkIcon size={15} />
                </a>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {confirmDeleteOpen && (
        <ConfirmModal
          title="Delete Event"
          message={`Are you sure you want to delete "${initialEvent.title}"? This cannot be undone.`}
          confirmLabel="Delete Event"
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      )}
    </>
  );
}
