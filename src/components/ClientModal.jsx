import { useState } from 'react';
import Modal from './Modal';
import { EyeIcon, EyeOffIcon, LockIcon } from './Icons';
import { extractErrorMessage } from '../api/client';
import { BUSINESS_TYPES } from '../utils/constants';
import { addDaysToDateStr, getTodayStr } from '../utils/dateUtils';

const OTHER_VALUE = '__OTHER__';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function resolveInitialBusinessType(raw) {
  if (!raw) {
    return { select: BUSINESS_TYPES[0], custom: '' };
  }
  if (BUSINESS_TYPES.includes(raw)) {
    return { select: raw, custom: '' };
  }
  return { select: OTHER_VALUE, custom: raw };
}

function validateForm(values) {
  const errors = {};
  if (!values.name.trim()) {
    errors.name = 'Client name is required.';
  }

  const finalBusinessType =
    values.businessTypeSelect === OTHER_VALUE
      ? values.customBusinessType.trim()
      : values.businessTypeSelect;
  if (!finalBusinessType) {
    errors.businessType =
      values.businessTypeSelect === OTHER_VALUE
        ? 'Please enter the business type.'
        : 'Business type is required.';
  }

  if (!values.startDate) {
    errors.startDate = 'Start date is required.';
  }
  if (!values.endDate) {
    errors.endDate = 'End date is required.';
  } else if (values.startDate && values.endDate < values.startDate) {
    errors.endDate = 'End date must be on or after the start date.';
  }

  const reels = values.reelsTarget === '' ? 0 : Number(values.reelsTarget);
  if (!Number.isInteger(reels) || reels < 0) {
    errors.reelsTarget = 'Enter a whole number of 0 or more.';
  }

  const posts = values.postsTarget === '' ? 0 : Number(values.postsTarget);
  if (!Number.isInteger(posts) || posts < 0) {
    errors.postsTarget = 'Enter a whole number of 0 or more.';
  }

  const trimmedEmail = values.email.trim().toLowerCase();
  if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
    errors.email = 'Please enter a valid email address.';
  }
  if (values.password && values.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }
  if (values.password && !trimmedEmail) {
    errors.email = 'Enter a client email when setting a password.';
  }

  return errors;
}

export default function ClientModal({ initialClient = null, onSave, onClose }) {
  const isEditing = Boolean(initialClient);
  const initialBiz = resolveInitialBusinessType(initialClient?.businessType);

  const [values, setValues] = useState(() => {
    const today = getTodayStr();
    return {
      name: initialClient?.name || '',
      businessTypeSelect: initialBiz.select,
      customBusinessType: initialBiz.custom,
      email: initialClient?.email || '',
      password: '',
      startDate: initialClient?.startDate || today,
      endDate: initialClient?.endDate || addDaysToDateStr(today, 30),
      reelsTarget: initialClient?.reelsTarget ?? 0,
      postsTarget: initialClient?.postsTarget ?? 0,
    };
  });
  const [endDateManuallyChanged, setEndDateManuallyChanged] = useState(isEditing);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(field, value) {
    if (field === 'endDate') {
      setEndDateManuallyChanged(true);
    }

    setValues((prev) => {
      const next = {
        ...prev,
        [field]: value,
        ...(field === 'businessTypeSelect' && value !== OTHER_VALUE
          ? { customBusinessType: '' }
          : {}),
      };

      // When adding a new client, keep end date 30 days after start date
      // until the admin manually edits the end date (or if it falls before start date).
      if (field === 'startDate' && value && !isEditing) {
        if (!endDateManuallyChanged || (prev.endDate && prev.endDate < value)) {
          next.endDate = addDaysToDateStr(value, 30);
        }
      }

      return next;
    });
    setFieldErrors((prev) => {
      const errorKey =
        field === 'businessTypeSelect' || field === 'customBusinessType'
          ? 'businessType'
          : field;
      if (!prev[errorKey] && !(field === 'startDate' && prev.endDate)) return prev;
      const next = { ...prev };
      delete next[errorKey];
      if (field === 'startDate' && !isEditing) {
        delete next.endDate;
      }
      return next;
    });
    if (serverError) setServerError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = validateForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const businessType =
      values.businessTypeSelect === OTHER_VALUE
        ? values.customBusinessType.trim()
        : values.businessTypeSelect;

    setSaving(true);
    setServerError('');
    try {
      const payload = {
        name: values.name.trim(),
        businessType,
        email: values.email.trim().toLowerCase() || null,
        startDate: values.startDate,
        endDate: values.endDate,
        reelsTarget: values.reelsTarget === '' ? 0 : Number(values.reelsTarget),
        postsTarget: values.postsTarget === '' ? 0 : Number(values.postsTarget),
      };
      if (values.password) {
        payload.password = values.password;
      }
      await onSave(payload);
    } catch (err) {
      const apiFieldErrors = err?.response?.data?.errors;
      if (apiFieldErrors && typeof apiFieldErrors === 'object') {
        setFieldErrors(apiFieldErrors);
      }
      setServerError(extractErrorMessage(err, 'Failed to save client.'));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={isEditing ? 'Edit Client' : 'Add Client'}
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
            form="client-form"
            className="btn btn-primary"
            disabled={saving}
          >
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add Client'}
          </button>
        </div>
      }
    >
      <form
        id="client-form"
        onSubmit={handleSubmit}
        noValidate
        style={{ display: 'contents' }}
      >
        {serverError && <div className="form-alert">{serverError}</div>}

        <div className="form-group">
          <label className="form-label" htmlFor="client-name">
            Client name <span className="required-star">*</span>
          </label>
          <input
            id="client-name"
            type="text"
            className={`form-input ${fieldErrors.name ? 'invalid' : ''}`}
            placeholder="e.g. Aarti Multi Services"
            value={values.name}
            onChange={(e) => handleChange('name', e.target.value)}
            autoFocus
          />
          {fieldErrors.name && (
            <span className="field-error">{fieldErrors.name}</span>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="client-business-type">
            Business type <span className="required-star">*</span>
          </label>
          <select
            id="client-business-type"
            className={`form-select ${fieldErrors.businessType && values.businessTypeSelect !== OTHER_VALUE ? 'invalid' : ''}`}
            value={values.businessTypeSelect}
            onChange={(e) => handleChange('businessTypeSelect', e.target.value)}
          >
            {BUSINESS_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
            <option value={OTHER_VALUE}>Other</option>
          </select>
          {values.businessTypeSelect !== OTHER_VALUE && fieldErrors.businessType && (
            <span className="field-error">{fieldErrors.businessType}</span>
          )}
        </div>

        {values.businessTypeSelect === OTHER_VALUE && (
          <div className="form-group">
            <label className="form-label" htmlFor="client-custom-business-type">
              Enter business type <span className="required-star">*</span>
            </label>
            <input
              id="client-custom-business-type"
              type="text"
              className={`form-input ${fieldErrors.businessType ? 'invalid' : ''}`}
              placeholder="e.g. Fitness studio, Salon, Clinic"
              value={values.customBusinessType}
              onChange={(e) => handleChange('customBusinessType', e.target.value)}
            />
            {fieldErrors.businessType && (
              <span className="field-error">{fieldErrors.businessType}</span>
            )}
          </div>
        )}

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="client-start-date">
              Start date <span className="required-star">*</span>
            </label>
            <input
              id="client-start-date"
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
            <label className="form-label" htmlFor="client-end-date">
              End date <span className="required-star">*</span>
            </label>
            <input
              id="client-end-date"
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
            <label className="form-label" htmlFor="client-reels-target">
              Reels target
            </label>
            <input
              id="client-reels-target"
              type="number"
              min="0"
              step="1"
              className={`form-input ${fieldErrors.reelsTarget ? 'invalid' : ''}`}
              value={values.reelsTarget}
              onChange={(e) => handleChange('reelsTarget', e.target.value)}
            />
            {fieldErrors.reelsTarget && (
              <span className="field-error">{fieldErrors.reelsTarget}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="client-posts-target">
              Posts target
            </label>
            <input
              id="client-posts-target"
              type="number"
              min="0"
              step="1"
              className={`form-input ${fieldErrors.postsTarget ? 'invalid' : ''}`}
              value={values.postsTarget}
              onChange={(e) => handleChange('postsTarget', e.target.value)}
            />
            {fieldErrors.postsTarget && (
              <span className="field-error">{fieldErrors.postsTarget}</span>
            )}
          </div>
        </div>

        <div className="client-portal-creds-box">
          <div className="client-portal-creds-title">
            <LockIcon size={13} />
            <span>Client Portal Login (read-only view at /login)</span>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="client-email">
              Client Email
            </label>
            <input
              id="client-email"
              type="email"
              autoComplete="off"
              className={`form-input ${fieldErrors.email ? 'invalid' : ''}`}
              placeholder="client@company.com"
              value={values.email}
              onChange={(e) => handleChange('email', e.target.value)}
            />
            {fieldErrors.email && (
              <span className="field-error">{fieldErrors.email}</span>
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="client-password">
              {isEditing
                ? initialClient?.hasPortalLogin
                  ? 'Reset / Change Password (leave blank to keep current)'
                  : 'Set Portal Password'
                : 'Client Password'}
            </label>
            <div className="password-input-wrap">
              <input
                id="client-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className={`form-input ${fieldErrors.password ? 'invalid' : ''}`}
                placeholder={
                  isEditing && initialClient?.hasPortalLogin
                    ? 'Leave blank to keep existing password'
                    : 'Min 6 characters (stored securely hashed)'
                }
                value={values.password}
                onChange={(e) => handleChange('password', e.target.value)}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
              </button>
            </div>
            {fieldErrors.password && (
              <span className="field-error">{fieldErrors.password}</span>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
