import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { updateAdminProfile } from '../api';
import { extractErrorMessage } from '../api/client';
import { setAdminToken } from '../utils/auth';
import {
  EditIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  UserIcon,
} from '../components/Icons';

export default function AdminProfilePage() {
  const { admin, setAdmin, onNotify } = useOutletContext();

  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordFields, setShowPasswordFields] = useState(false);

  const [email, setEmail] = useState(admin?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  function handleStartEdit() {
    setEmail(admin?.email || '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setShowPasswordFields(false);
    setError('');
    setFieldErrors({});
    setSuccessMsg('');
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setEmail(admin?.email || '');
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setShowPasswordFields(false);
    setError('');
    setFieldErrors({});
    setIsEditing(false);
  }

  function handleTogglePasswordFields() {
    setShowPasswordFields((prev) => {
      if (prev) {
        setNewPassword('');
        setConfirmPassword('');
        setShowNew(false);
        setShowConfirm(false);
        setFieldErrors((errs) => ({
          ...errs,
          newPassword: undefined,
          confirmPassword: undefined,
        }));
      }
      return !prev;
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const nextErrors = {};
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!currentPassword) {
      nextErrors.currentPassword = 'Current password is required to update.';
    }
    if (showPasswordFields) {
      if (!newPassword || newPassword.length < 6) {
        nextErrors.newPassword = 'New password must be at least 6 characters.';
      }
      if (newPassword !== confirmPassword) {
        nextErrors.confirmPassword = 'Passwords do not match.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const payload = {
        currentPassword,
        email: trimmedEmail,
        ...(showPasswordFields && newPassword ? { newPassword } : {}),
      };
      const res = await updateAdminProfile(payload);
      setAdminToken(res.token);
      setAdmin(res.admin);
      setEmail(res.admin.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordFields(false);
      setIsEditing(false);
      setSuccessMsg(
        res.message ||
        'Profile updated. A new session token has been issued.'
      );
      onNotify?.('Admin profile updated', 'success');
    } catch (err) {
      const apiErrors = err?.response?.data?.errors;
      if (apiErrors && typeof apiErrors === 'object') {
        setFieldErrors(apiErrors);
      }
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-profile-center">
      <div className="admin-profile-card">
        <div className="admin-profile-hero">
          <div className="admin-profile-avatar">
            <UserIcon size={26} />
          </div>
          <h2 className="admin-profile-title">{admin?.email}</h2>
          <span className="admin-profile-role-pill">Administrator Account</span>
        </div>

        {successMsg && !isEditing && (
          <div className="admin-success-alert" role="status">
            {successMsg}
          </div>
        )}

        {!isEditing ? (
          <div className="admin-profile-view">
            <div className="admin-profile-readonly-row">
              <span className="admin-profile-readonly-label">Email</span>
              <span className="admin-profile-readonly-value">
                {admin?.email}
              </span>
            </div>

            <div className="admin-profile-readonly-row">
              <span className="admin-profile-readonly-label">Password</span>
              <span className="admin-profile-readonly-value admin-profile-masked">
                ••••••••
              </span>
            </div>

            <button
              type="button"
              className="btn btn-primary admin-profile-submit"
              onClick={handleStartEdit}
            >
              <EditIcon size={15} />
              Edit Profile
            </button>
          </div>
        ) : (
          <form
            className="admin-profile-form"
            onSubmit={handleSubmit}
            noValidate
          >
            {error && (
              <div className="form-alert" role="alert">
                {error}
              </div>
            )}

            <div className="form-group">
              <label className="form-label" htmlFor="profile-email">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                className={`form-input ${fieldErrors.email ? 'invalid' : ''}`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((p) => ({ ...p, email: undefined }));
                }}
              />
              {fieldErrors.email && (
                <span className="field-error">{fieldErrors.email}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="profile-current-password">
                Current Password <span className="required-star">*</span>
              </label>
              <div className="password-input-wrap">
                <input
                  id="profile-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`form-input ${fieldErrors.currentPassword ? 'invalid' : ''}`}
                  placeholder="Enter current password to confirm"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setFieldErrors((p) => ({
                      ...p,
                      currentPassword: undefined,
                    }));
                  }}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                >
                  {showCurrent ? (
                    <EyeOffIcon size={16} />
                  ) : (
                    <EyeIcon size={16} />
                  )}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <span className="field-error">
                  {fieldErrors.currentPassword}
                </span>
              )}
            </div>

            <div className="admin-profile-pw-toggle-row">
              <button
                type="button"
                className="btn portal-password-btn"
                onClick={handleTogglePasswordFields}
              >
                <LockIcon size={14} />
                {showPasswordFields
                  ? 'Cancel Password Change'
                  : 'Change Password'}
              </button>
            </div>

            {showPasswordFields && (
              <div className="admin-profile-pw-box">
                <div className="form-group">
                  <label className="form-label" htmlFor="profile-new-password">
                    New Password <span className="required-star">*</span>
                  </label>
                  <div className="password-input-wrap">
                    <input
                      id="profile-new-password"
                      type={showNew ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`form-input ${fieldErrors.newPassword ? 'invalid' : ''}`}
                      placeholder="Min 6 characters"
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setFieldErrors((p) => ({
                          ...p,
                          newPassword: undefined,
                        }));
                      }}
                      autoFocus
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowNew((v) => !v)}
                      aria-label={showNew ? 'Hide password' : 'Show password'}
                    >
                      {showNew ? (
                        <EyeOffIcon size={16} />
                      ) : (
                        <EyeIcon size={16} />
                      )}
                    </button>
                  </div>
                  {fieldErrors.newPassword && (
                    <span className="field-error">
                      {fieldErrors.newPassword}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label
                    className="form-label"
                    htmlFor="profile-confirm-password"
                  >
                    Confirm Password <span className="required-star">*</span>
                  </label>
                  <div className="password-input-wrap">
                    <input
                      id="profile-confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      className={`form-input ${fieldErrors.confirmPassword ? 'invalid' : ''}`}
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setFieldErrors((p) => ({
                          ...p,
                          confirmPassword: undefined,
                        }));
                      }}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? (
                        <EyeOffIcon size={16} />
                      ) : (
                        <EyeIcon size={16} />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span className="field-error">
                      {fieldErrors.confirmPassword}
                    </span>
                  )}
                </div>
              </div>
            )}


            <div className="admin-profile-btn-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleCancelEdit}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                <LockIcon size={15} />
                {saving ? 'Updating...' : 'Update Profile'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
