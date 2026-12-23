import { useState } from 'react';
import Modal from './Modal';
import ConfirmModal from './ConfirmModal';
import { ExternalLinkIcon, TrashIcon } from './Icons';
import { CAMPAIGN_STATUSES } from '../utils/constants';
import { extractErrorMessage } from '../api/client';

function getSafeExternalUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function validateCampaign(values) {
  const errors = {};
  if (!values.title.trim()) {
    errors.title = 'Campaign title is required.';
  }
  if (values.startDate && values.endDate && values.endDate < values.startDate) {
    errors.endDate = 'End date must be on or after start date.';
  }
  return errors;
}

export default function CampaignModal({
  initialCampaign = null,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(initialCampaign);
  const [values, setValues] = useState({
    title: initialCampaign?.title || '',
    budget: initialCampaign?.budget || '',
    objective: initialCampaign?.objective || '',
    cta: initialCampaign?.cta || '',
    duration: initialCampaign?.duration || '',
    startDate: initialCampaign?.startDate || '',
    endDate: initialCampaign?.endDate || '',
    platform: initialCampaign?.platform || '',
    status: initialCampaign?.status || 'PLANNED',
    notes: initialCampaign?.notes || '',
    link: initialCampaign?.link || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const safeHref = getSafeExternalUrl(values.link);

  function handleChange(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }));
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
    const errors = validateCampaign(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      await onSave({
        title: values.title.trim(),
        budget: values.budget.trim() || null,
        objective: values.objective.trim() || null,
        cta: values.cta.trim() || null,
        duration: values.duration.trim() || null,
        startDate: values.startDate || null,
        endDate: values.endDate || null,
        platform: values.platform.trim() || null,
        status: values.status,
        notes: values.notes.trim() || null,
        link: values.link.trim() || null,
      });
    } catch (err) {
      const apiFieldErrors = err?.response?.data?.errors;
      if (apiFieldErrors && typeof apiFieldErrors === 'object') {
        setFieldErrors(apiFieldErrors);
      }
      setServerError(extractErrorMessage(err, 'Failed to save campaign.'));
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    setServerError('');
    try {
      await onDelete(initialCampaign.id);
    } catch (err) {
      setServerError(extractErrorMessage(err, 'Failed to delete campaign.'));
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  return (
    <>
      <Modal
        title={isEditing ? 'Edit Campaign' : 'Add Campaign'}
        onClose={saving || deleting ? () => {} : onClose}
        footer={
          <div className={`modal-footer ${isEditing ? 'split' : ''}`}>
            {isEditing && (
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={saving || deleting}
              >
                <TrashIcon size={14} />
                Delete
              </button>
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
                form="campaign-form"
                className="btn btn-primary"
                disabled={saving || deleting}
              >
                {saving ? 'Saving...' : 'Save Campaign'}
              </button>
            </div>
          </div>
        }
      >
        <form
          id="campaign-form"
          onSubmit={handleSubmit}
          noValidate
          style={{ display: 'contents' }}
        >
          {serverError && <div className="form-alert">{serverError}</div>}

          <div className="form-group">
            <label className="form-label" htmlFor="campaign-title">
              Title <span className="required-star">*</span>
            </label>
            <input
              id="campaign-title"
              type="text"
              className={`form-input ${fieldErrors.title ? 'invalid' : ''}`}
              placeholder="e.g. Free profile audit lead ad"
              value={values.title}
              onChange={(e) => handleChange('title', e.target.value)}
              autoFocus
            />
            {fieldErrors.title && (
              <span className="field-error">{fieldErrors.title}</span>
            )}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="campaign-budget">
                Starting budget
              </label>
              <input
                id="campaign-budget"
                type="text"
                className="form-input"
                placeholder="e.g. ₹300–500 a day"
                value={values.budget}
                onChange={(e) => handleChange('budget', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="campaign-objective">
                Objective
              </label>
              <input
                id="campaign-objective"
                type="text"
                className="form-input"
                placeholder="e.g. Leads (instant form)"
                value={values.objective}
                onChange={(e) => handleChange('objective', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="campaign-cta">
                Creative and CTA
              </label>
              <input
                id="campaign-cta"
                type="text"
                className="form-input"
                placeholder='e.g. Promo reel. CTA: "Get free audit".'
                value={values.cta}
                onChange={(e) => handleChange('cta', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="campaign-duration">
                Duration
              </label>
              <input
                id="campaign-duration"
                type="text"
                className="form-input"
                placeholder="e.g. 7 days, 1 month"
                value={values.duration}
                onChange={(e) => handleChange('duration', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="campaign-start-date">
                Start date
              </label>
              <input
                id="campaign-start-date"
                type="date"
                className={`form-input ${fieldErrors.startDate ? 'invalid' : ''}`}
                value={values.startDate}
                onChange={(e) => handleChange('startDate', e.target.value)}
              />
              {fieldErrors.startDate && (
                <span className="field-error">{fieldErrors.startDate}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="campaign-end-date">
                End date
              </label>
              <input
                id="campaign-end-date"
                type="date"
                min={values.startDate || undefined}
                className={`form-input ${fieldErrors.endDate ? 'invalid' : ''}`}
                value={values.endDate}
                onChange={(e) => handleChange('endDate', e.target.value)}
              />
              {fieldErrors.endDate && (
                <span className="field-error">{fieldErrors.endDate}</span>
              )}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label" htmlFor="campaign-platform">
                Platform
              </label>
              <input
                id="campaign-platform"
                type="text"
                className="form-input"
                placeholder="e.g. Meta Ads, Instagram"
                value={values.platform}
                onChange={(e) => handleChange('platform', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="campaign-status">
                Status
              </label>
              <select
                id="campaign-status"
                className="form-select"
                value={values.status}
                onChange={(e) => handleChange('status', e.target.value)}
              >
                {CAMPAIGN_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="campaign-notes">
              Audience / Notes
            </label>
            <textarea
              id="campaign-notes"
              className="form-textarea"
              placeholder="e.g. Nagpur and Vidarbha, age 25–50. Interests: small business owners, entrepreneurship."
              value={values.notes}
              onChange={(e) => handleChange('notes', e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="campaign-link">
              Link
            </label>
            <div className="link-row">
              <input
                id="campaign-link"
                type="text"
                className="form-input"
                placeholder="https://drive.google.com/... or Ads Manager link"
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
          title="Delete Campaign"
          message={`Are you sure you want to delete "${initialCampaign.title}"? This cannot be undone.`}
          confirmLabel="Delete Campaign"
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      )}
    </>
  );
}
