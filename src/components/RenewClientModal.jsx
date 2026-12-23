import { useState } from 'react';
import Modal from './Modal';
import { RefreshIcon } from './Icons';
import { extractErrorMessage } from '../api/client';
import { addMonthsToDateStr, formatDisplayDate } from '../utils/dateUtils';

const QUICK_MONTHS = [1, 2, 3, 6];

export default function RenewClientModal({ client, onRenew, onClose }) {
  const [selectedMonths, setSelectedMonths] = useState(1);
  const [newEndDate, setNewEndDate] = useState(() =>
    addMonthsToDateStr(client.endDate, 1)
  );
  const [addReelsTarget, setAddReelsTarget] = useState(0);
  const [addPostsTarget, setAddPostsTarget] = useState(0);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const previewReelsTotal =
    (Number(client.reelsTarget) || 0) +
    (Number.isInteger(Number(addReelsTarget)) && Number(addReelsTarget) >= 0
      ? Number(addReelsTarget)
      : 0);
  const previewPostsTotal =
    (Number(client.postsTarget) || 0) +
    (Number.isInteger(Number(addPostsTarget)) && Number(addPostsTarget) >= 0
      ? Number(addPostsTarget)
      : 0);

  function handleQuickSelect(months) {
    setSelectedMonths(months);
    setNewEndDate(addMonthsToDateStr(client.endDate, months));
    setFieldErrors((prev) => {
      if (!prev.newEndDate) return prev;
      const next = { ...prev };
      delete next.newEndDate;
      return next;
    });
    if (serverError) setServerError('');
  }

  function handleDateChange(val) {
    setSelectedMonths(null);
    setNewEndDate(val);
    setFieldErrors((prev) => {
      if (!prev.newEndDate) return prev;
      const next = { ...prev };
      delete next.newEndDate;
      return next;
    });
    if (serverError) setServerError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};

    if (!newEndDate) {
      errors.newEndDate = 'Please select a new end date.';
    } else if (newEndDate <= client.endDate) {
      errors.newEndDate = `New end date must be after ${formatDisplayDate(client.endDate)}.`;
    }

    const reelsNum = addReelsTarget === '' ? 0 : Number(addReelsTarget);
    if (!Number.isInteger(reelsNum) || reelsNum < 0) {
      errors.addReelsTarget = 'Enter a whole number of 0 or more.';
    }

    const postsNum = addPostsTarget === '' ? 0 : Number(addPostsTarget);
    if (!Number.isInteger(postsNum) || postsNum < 0) {
      errors.addPostsTarget = 'Enter a whole number of 0 or more.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    setServerError('');
    try {
      await onRenew({
        newEndDate,
        addReelsTarget: reelsNum,
        addPostsTarget: postsNum,
      });
    } catch (err) {
      const apiFieldErrors = err?.response?.data?.errors;
      if (apiFieldErrors && typeof apiFieldErrors === 'object') {
        setFieldErrors(apiFieldErrors);
      }
      setServerError(extractErrorMessage(err, 'Failed to renew client plan.'));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={`Renew Plan — ${client.name}`}
      onClose={saving ? () => {} : onClose}
      footer={
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="renew-client-form"
            className="btn btn-renew"
            disabled={saving}
          >
            <RefreshIcon size={14} />
            {saving ? 'Renewing...' : 'Renew Client'}
          </button>
        </div>
      }
    >
      <form
        id="renew-client-form"
        onSubmit={handleSubmit}
        noValidate
        style={{ display: 'contents' }}
      >
        {serverError && <div className="form-alert">{serverError}</div>}

        <div className="renew-summary-box">
          <div className="renew-summary-label">Current plan period</div>
          <div className="renew-summary-dates">
            {formatDisplayDate(client.startDate)} – {formatDisplayDate(client.endDate)}
          </div>
          <div className="renew-summary-note">
            Previous dates and events stay untouched. Only the end date (and
            optional targets below) will be extended.
          </div>
        </div>

        <div className="form-group">
          <span className="form-label">Extend by</span>
          <div className="renew-quick-grid">
            {QUICK_MONTHS.map((m) => (
              <button
                key={m}
                type="button"
                className={`renew-quick-btn ${selectedMonths === m ? 'active' : ''}`}
                onClick={() => handleQuickSelect(m)}
              >
                +{m} {m === 1 ? 'Month' : 'Months'}
              </button>
            ))}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="renew-end-date">
            New end date <span className="required-star">*</span>
          </label>
          <input
            id="renew-end-date"
            type="date"
            min={addMonthsToDateStr(client.endDate, 0)}
            className={`form-input ${fieldErrors.newEndDate ? 'invalid' : ''}`}
            value={newEndDate}
            onChange={(e) => handleDateChange(e.target.value)}
          />
          {fieldErrors.newEndDate && (
            <span className="field-error">{fieldErrors.newEndDate}</span>
          )}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="renew-reels">
              Add Reels target
            </label>
            <input
              id="renew-reels"
              type="number"
              min="0"
              step="1"
              className={`form-input ${fieldErrors.addReelsTarget ? 'invalid' : ''}`}
              value={addReelsTarget}
              onChange={(e) => setAddReelsTarget(e.target.value)}
            />
            <span className="renew-preview">
              {client.reelsTarget} → <strong>{previewReelsTotal} total</strong>
            </span>
            {fieldErrors.addReelsTarget && (
              <span className="field-error">{fieldErrors.addReelsTarget}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="renew-posts">
              Add Posts target
            </label>
            <input
              id="renew-posts"
              type="number"
              min="0"
              step="1"
              className={`form-input ${fieldErrors.addPostsTarget ? 'invalid' : ''}`}
              value={addPostsTarget}
              onChange={(e) => setAddPostsTarget(e.target.value)}
            />
            <span className="renew-preview">
              {client.postsTarget} → <strong>{previewPostsTotal} total</strong>
            </span>
            {fieldErrors.addPostsTarget && (
              <span className="field-error">{fieldErrors.addPostsTarget}</span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
