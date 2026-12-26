import React, { useEffect, useState } from 'react';
import { IconX, IconSparkles } from './Icons';

export default function AuthModal({ open, initialMode = 'login', onClose, onAuth, loading }) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError('');
  }, [initialMode, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await onAuth(mode, { username, email, password });
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    }
  }

  async function quickLogin(demoEmail) {
    setError('');
    try {
      await onAuth('login', { email: demoEmail, password: 'demo123' });
      onClose();
    } catch (err) {
      setError(err.message || 'Demo login failed.');
    }
  }

  function copyCreds() {
    navigator.clipboard?.writeText('yasin@demo.dev / demo123').catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{mode === 'login' ? 'Welcome back' : 'Join vibe.'}</h2>
            <p className="muted-sub">
              {mode === 'login' ? 'Sign in to post, like, vote & comment.' : 'Create your free handle in seconds.'}
            </p>
          </div>
          <button className="icon-circle-btn" onClick={onClose} aria-label="Close modal">
            <IconX />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
          <button type="button" className="demo-login-btn" onClick={() => quickLogin('yasin@demo.dev')} disabled={loading}>
            <IconSparkles />
            <span>@yasin_dev</span>
          </button>
          <button
            type="button"
            className="demo-login-btn"
            style={{ background: 'linear-gradient(135deg, #d1fae5, #e0f2fe)', color: '#065f46' }}
            onClick={() => quickLogin('ananya@demo.dev')}
            disabled={loading}
          >
            <IconSparkles />
            <span>@ananya_ui</span>
          </button>
        </div>

        <button
          type="button"
          onClick={copyCreds}
          className="btn-soft full-width"
          style={{ fontSize: 11.5, padding: '6px 10px', marginBottom: 4 }}
        >
          {copied ? 'Copied demo credentials!' : 'Copy demo login: yasin@demo.dev / demo123'}
        </button>

        <div className="divider-label"><span>or continue with email</span></div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <label>
              <span>Username</span>
              <input
                type="text"
                placeholder="e.g. yasin_dev"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
              />
              {username.length > 0 && (
                <small
                  className={`field-hint ${/^[a-zA-Z0-9_]{3,20}$/.test(username) ? 'valid' : 'warn'}`}
                >
                  {/^[a-zA-Z0-9_]{3,20}$/.test(username)
                    ? 'Looks good — 3–20 letters, numbers, or _'
                    : 'Use 3–20 letters, numbers, or underscores only'}
                </small>
              )}
            </label>
          )}
          <label>
            <span>Email</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            <span>Password</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                style={{ flex: 1 }}
                type={showPass ? 'text' : 'password'}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
              />
              <button
                type="button"
                className="btn-soft"
                onClick={() => setShowPass((s) => !s)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </label>

          {error && <div className="inline-error">{error}</div>}

          <button type="submit" className="btn-primary full-width" disabled={loading}>
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <p className="modal-switch">
          {mode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
          <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
