import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clientLogin, fetchClientPortal } from '../api';
import { extractErrorMessage } from '../api/client';
import {
  clearClientToken,
  hasClientToken,
  setClientToken,
} from '../utils/auth';
import { EyeIcon, EyeOffIcon, LockIcon } from '../components/Icons';

export default function ClientLoginPage({ onNotify }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkingExisting, setCheckingExisting] = useState(() =>
    hasClientToken()
  );

  useEffect(() => {
    let active = true;
    if (!hasClientToken()) return () => {};

    fetchClientPortal()
      .then(() => {
        if (!active) return;
        navigate('/portal', { replace: true });
      })
      .catch(() => {
        if (!active) return;
        clearClientToken();
        setCheckingExisting(false);
      });

    return () => {
      active = false;
    };
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await clientLogin({ email: trimmedEmail, password });
      setClientToken(res.token);
      onNotify?.(`Welcome, ${res.client.name}`, 'success');
      navigate('/portal', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
      setSubmitting(false);
    }
  }

  if (checkingExisting) {
    return (
      <div className="admin-boot-screen">
        <div className="spinner" />
        <span>Loading your portal...</span>
      </div>
    );
  }

  return (
    <div className="portal-login-page">
      <div className="portal-login-card">
        <div className="portal-login-brand">
          <img
            src="/ams-full-logo.png"
            alt="Aarti Multi Services Pvt. Ltd."
            className="ams-full-logo"
          />
          <span className="portal-pill">Client Content Portal</span>
          <h1>Track your content calendar</h1>
          <p>
            Sign in to view your upcoming reels, posts, stories, progress, and
            active campaigns.
          </p>
        </div>

        <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
          {error && (
            <div className="form-alert" role="alert">
              {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="portal-email">
              Email address
            </label>
            <input
              id="portal-email"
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
            <label className="form-label" htmlFor="portal-password">
              Password
            </label>
            <div className="password-input-wrap">
              <input
                id="portal-password"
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
            className="btn portal-login-btn"
            disabled={submitting}
          >
            <LockIcon size={15} />
            {submitting ? 'Signing in...' : 'Sign in to Portal'}
          </button>
        </form>

        <div className="portal-login-note">
          Read-only client access powered by Aarti Multi Services Pvt. Ltd.
        </div>
      </div>
    </div>
  );
}
