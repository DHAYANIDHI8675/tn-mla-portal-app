import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../auth/AdminAuthContext.jsx';
import { api } from '../api/client.js';

export default function AdminLogin() {
  const { isAuthenticated, loading: sessionLoading, login, updateSession } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('admin@tnmla.local');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState('login');
  const [recoveryHint, setRecoveryHint] = useState('');
  const [recovery, setRecovery] = useState({ recovery_code: '', new_password: '', confirm_password: '' });

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  if (!sessionLoading && isAuthenticated) return <Navigate to="/admin" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      const requestedPath = location.state?.from;
      const destination = requestedPath === '/notes' || requestedPath?.startsWith('/admin')
        ? requestedPath
        : '/admin';
      navigate(destination, { replace: true });
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function openRecovery() {
    setMode('recovery'); setError('');
    if (recoveryHint) return;
    try {
      const response = await api.getAdminRecoveryHint();
      setRecoveryHint(response.hint || 'Use the private recovery code configured by the portal owner.');
    } catch { setRecoveryHint('Use the private recovery code configured by the portal owner.'); }
  }

  async function handleRecovery(event) {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      const response = await api.recoverAdminPassword({ email: email.trim(), ...recovery });
      updateSession(response); navigate('/admin', { replace: true });
    } catch (requestError) { setError(requestError.message || 'Unable to recover access.'); }
    finally { setSubmitting(false); }
  }

  return (
    <section className={`admin-login-page${ready ? ' is-ready' : ''}`}>
      <div className="admin-login-backdrop" aria-hidden="true" />
      <div className="admin-login-main wrap">
        <section className={`admin-login-card${mode === 'recovery' ? ' is-recovery' : ''}`} aria-labelledby="admin-login-title">
          <div className="admin-login-card-topline">
            <span className="admin-secure-badge"><i /> {mode === 'recovery' ? 'Secure recovery' : 'Secure sign in'}</span>
            <span className="admin-card-number">{mode === 'recovery' ? 'Owner verification' : 'Administrator portal'}</span>
          </div>
          <div className="admin-login-copy">
            <span className="admin-mini-seal">TN</span>
            <div>
              <h1 id="admin-login-title">{mode === 'recovery' ? 'Recover administrator access' : 'Administrator sign in'}</h1>
              <p>{mode === 'recovery' ? 'Verify the private recovery code and choose a new password.' : 'Enter your credentials to manage the TN MLA Portal.'}</p>
            </div>
          </div>

          {mode === 'login' ? <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
            <label className="admin-form-field">
              <span>Email address</span>
              <div className="admin-input-shell">
                <span className="admin-input-icon" aria-hidden="true">@</span>
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="admin@example.com"
                  required
                />
              </div>
            </label>

            <button className="admin-forgot-password" type="button" onClick={openRecovery}>Forgot your password?</button>

            <label className="admin-form-field">
              <span>Password</span>
              <div className="admin-input-shell">
                <span className="admin-input-icon admin-key-icon" aria-hidden="true">◆</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  className="admin-password-toggle"
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </label>

            {error && <div className="admin-login-error" role="alert"><span>!</span>{error}</div>}

            <button className="admin-login-submit" type="submit" disabled={submitting || !email || !password}>
              <span>{submitting ? 'Signing you in…' : 'Sign in to administration'}</span>
              {!submitting && <b aria-hidden="true">→</b>}
              {submitting && <i className="admin-button-spinner" aria-hidden="true" />}
            </button>
          </form> : <form className="admin-login-form admin-recovery-form" onSubmit={handleRecovery} noValidate>
            <label className="admin-form-field"><span>Administrator email</span><div className="admin-input-shell"><span className="admin-input-icon">@</span><input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></div></label>
            <div className="admin-recovery-hint"><span>i</span><p><b>Recovery hint</b>{recoveryHint || 'Loading the owner-configured hint…'}</p></div>
            <label className="admin-form-field"><span>Private recovery code</span><div className="admin-input-shell"><span className="admin-input-icon admin-key-icon">◆</span><input type="password" autoComplete="off" value={recovery.recovery_code} onChange={(event) => setRecovery((current) => ({ ...current, recovery_code: event.target.value }))} required /></div></label>
            <label className="admin-form-field"><span>New password</span><div className="admin-input-shell"><span className="admin-input-icon admin-key-icon">◆</span><input type="password" autoComplete="new-password" minLength="10" value={recovery.new_password} onChange={(event) => setRecovery((current) => ({ ...current, new_password: event.target.value }))} required /></div></label>
            <label className="admin-form-field"><span>Confirm new password</span><div className="admin-input-shell"><span className="admin-input-icon admin-key-icon">◆</span><input type="password" autoComplete="new-password" minLength="10" value={recovery.confirm_password} onChange={(event) => setRecovery((current) => ({ ...current, confirm_password: event.target.value }))} required /></div></label>
            <p className="admin-password-rule">Use uppercase, lowercase, a number and a symbol. Old passwords cannot be used as a recovery shortcut.</p>
            {error && <div className="admin-login-error" role="alert"><span>!</span>{error}</div>}
            <button className="admin-login-submit" type="submit" disabled={submitting || !email || !recovery.recovery_code || !recovery.new_password || !recovery.confirm_password}><span>{submitting ? 'Securing your account…' : 'Reset password and sign in'}</span>{!submitting && <b>→</b>}</button>
            <button className="admin-recovery-back" type="button" onClick={() => { setMode('login'); setError(''); }}>← Back to normal sign in</button>
          </form>}

          <div className="admin-login-footnote">
            <span className="admin-lock-mark" aria-hidden="true">◆</span>
            <p><b>Protected administrator area</b><small>Only authorized portal administrators can sign in.</small></p>
          </div>
          <Link className="admin-login-public-link" to="/">
            <span aria-hidden="true">←</span> Return to the public portal
          </Link>
        </section>
      </div>
    </section>
  );
}
