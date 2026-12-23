import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminLogin, fetchAdminMe } from '../api';
import { extractErrorMessage } from '../api/client';
import { clearAdminToken, hasAdminToken, setAdminToken } from '../utils/auth';
import { EyeIcon, EyeOffIcon, LockIcon } from '../components/Icons';

export default function AdminLoginPage({ onNotify }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(() =>
    hasAdminToken()
  );

  useEffect(() => {
    let active = true;
    if (!hasAdminToken()) return () => {};

    fetchAdminMe()
      .then(() => {
        if (!active) return;
        navigate('/socialhubamsadmin/calendar', { replace: true });
      })
      .catch(() => {
        if (!active) return;
        clearAdminToken();
        setCheckingExisting(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await adminLogin({ email: trimmedEmail, password });
      setAdminToken(res.token);
      onNotify?.('Signed in as Admin', 'success');
      navigate('/socialhubamsadmin/calendar', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
      setSubmitting(false);
    }
  }

  if (checkingExisting) {
    return (
      <div className="admin-boot-screen">
        <div className="spinner" />
        <span>Checking session...</span>
      </div>
    );
  }

  return (
    <div className="admin-login-page">
      <div className="admin-login-card">
        <div className="admin-login-brand">
          <img
            src="/ams-full-logo.png"
            alt="Aarti Multi Services Pvt. Ltd."
            className="ams-full-logo"
          />
          <span className="admin-badge">Admin Console</span>
          <h1>Welcome back</h1>
          <p>Sign in to manage clients, content calendars, and campaigns.</p>
        </div>

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="form-alert" role="alert">
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="admin-login-email">
              Email address
            </label>
            <input
              id="admin-login-email"
              type="email"
              autoComplete="username"
              className="form-input"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="admin-login-password">
              Password
            </label>
            <div className="password-input-wrap">
              <input
                id="admin-login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOffIcon size={16} />
                ) : (
                  <EyeIcon size={16} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary admin-login-submit"
            disabled={submitting}
          >
            <LockIcon size={15} />
            {submitting ? 'Signing in...' : 'Sign in to Admin'}
          </button>
        </form>

        <div className="admin-login-footer">
          <Link to="/" className="back-link">
            Back to public view
          </Link>
        </div>
      </div>
    </div>
  );
}
