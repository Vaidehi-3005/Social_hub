import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { updateAdminProfile } from '../api';
import { extractErrorMessage } from '../api/client';
import { setAdminToken } from '../utils/auth';
import { EyeIcon, EyeOffIcon, LockIcon, UserIcon } from '../components/Icons';

export default function AdminProfilePage() {
  const { admin, setAdmin, onNotify } = useOutletContext();

  const [email, setEmail] = useState(admin?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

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
      nextErrors.currentPassword = 'Current password is required to save changes.';
    }
    if (newPassword && newPassword.length < 6) {
      nextErrors.newPassword = 'New password must be at least 6 characters.';
    }
    if (newPassword && newPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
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
        ...(newPassword ? { newPassword } : {}),
      };
      const res = await updateAdminProfile(payload);
      setAdminToken(res.token);
      setAdmin(res.admin);
      setEmail(res.admin.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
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

        <form className="admin-profile-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="form-alert" role="alert">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="admin-success-alert" role="status">
              {successMsg}
            </div>
          )}

          <div className="admin-profile-section">
            <div className="admin-profile-section-label">Account Email</div>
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
          </div>

          <div className="admin-profile-divider" />

          <div className="admin-profile-section">
            <div className="admin-profile-section-label">Security &amp; Password</div>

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
                    setFieldErrors((p) => ({ ...p, currentPassword: undefined }));
                  }}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                >
                  {showCurrent ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                </button>
              </div>
              {fieldErrors.currentPassword && (
                <span className="field-error">{fieldErrors.currentPassword}</span>
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label" htmlFor="profile-new-password">
                  New Password <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span>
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
                      setFieldErrors((p) => ({ ...p, newPassword: undefined }));
                    }}
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? 'Hide password' : 'Show password'}
                  >
                    {showNew ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                </div>
                {fieldErrors.newPassword && (
                  <span className="field-error">{fieldErrors.newPassword}</span>
                )}
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="profile-confirm-password">
                  Confirm New Password
                </label>
                <input
                  id="profile-confirm-password"
                  type="password"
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
                {fieldErrors.confirmPassword && (
                  <span className="field-error">
                    {fieldErrors.confirmPassword}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="admin-profile-security-note">
            <LockIcon size={14} />
            <span>
              Saving rotates your JWT session token and automatically logs out
              older sessions.
            </span>
          </div>

          <button
            type="submit"
            className="btn btn-primary admin-profile-submit"
            disabled={saving}
          >
            <LockIcon size={15} />
            {saving ? 'Updating...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
