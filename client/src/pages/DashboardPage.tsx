import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';

type OtpState = 'idle' | 'loading' | 'success' | 'error';

interface OtpResult {
  code: string;
  expiresHintMinutes: number;
}

export function DashboardPage() {
  const { session, user } = useAuth();
  const { profile, loading: profileLoading } = useProfile(user?.id);
  const [otpState, setOtpState] = useState<OtpState>('idle');
  const [otpResult, setOtpResult] = useState<OtpResult | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);

  const firstName = profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'User';

  const handleRequestCode = async () => {
    if (!session) return;
    setOtpState('loading');
    setOtpError(null);
    setOtpResult(null);

    try {
      const res = await fetch('/api/otp/request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      const data = await res.json() as Record<string, unknown>;

      if (res.ok && data.success) {
        setOtpResult({ code: data.code as string, expiresHintMinutes: data.expiresHintMinutes as number });
        setOtpState('success');
      } else {
        const msg = (data.error as string) || 'Failed to retrieve code.';
        const hint = data.hint as string | undefined;
        setOtpError(hint ? `${msg}\n${hint}` : msg);
        setOtpState('error');
      }
    } catch {
      setOtpError('Network error. Please check your connection.');
      setOtpState('error');
    }
  };

  const handleReset = () => {
    setOtpState('idle');
    setOtpResult(null);
    setOtpError(null);
  };

  return (
    <>
      {/* Greeting */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 className="greeting-text">Hello, {firstName}</h1>
        <p className="greeting-sub">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Netflix email badge */}
      {!profileLoading && (
        <div>
          {profile?.netflix_email ? (
            <div className="email-badge">
              <span className="email-badge-dot" />
              <span>Monitoring: {profile.netflix_email}</span>
            </div>
          ) : (
            <div className="alert alert-info" style={{ marginBottom: '1.5rem' }}>
              No Netflix email configured.{' '}
              <Link to="/profile" style={{ color: 'var(--brand)', fontWeight: 600 }}>
                Set it in Profile →
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Request Card */}
      <div className="card">
        <h2 className="card-title">Request Netflix Code</h2>
        <p className="card-subtitle">
          Click the button below to fetch the latest verification code from Gmail inbox.
        </p>

        {/* Idle */}
        {otpState === 'idle' && (
          <button
            className="btn btn-primary"
            onClick={handleRequestCode}
            disabled={!profile?.netflix_email || profileLoading}
            style={{ maxWidth: 280 }}
          >
            Minta Kode
          </button>
        )}

        {/* Loading */}
        {otpState === 'loading' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--muted)' }}>
            <span className="spinner" />
            <span>Searching Gmail inbox…</span>
          </div>
        )}

        {/* Success */}
        {otpState === 'success' && otpResult && (
          <div>
            <div className="status-success" style={{ marginBottom: '0.5rem' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
              </svg>
              Code found!
            </div>

            {/* OTP digit display */}
            <div className="otp-display" aria-label={`Verification code: ${otpResult.code}`}>
              {otpResult.code.split('').map((digit, i) => (
                <div
                  key={i}
                  className="otp-digit"
                  style={{ animationDelay: `${i * 0.06}s` }}
                >
                  {digit}
                </div>
              ))}
            </div>

            <p className="otp-expires">
              ⏱ Use within {otpResult.expiresHintMinutes} minutes
            </p>

            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button
                className="btn btn-ghost"
                onClick={handleReset}
                style={{ maxWidth: 160 }}
              >
                Request Again
              </button>
            </div>
          </div>
        )}

        {/* Error */}
        {otpState === 'error' && otpError && (
          <div>
            <div className="alert alert-error" style={{ whiteSpace: 'pre-line' }}>
              {otpError}
            </div>
            <button
              className="btn btn-ghost"
              onClick={handleReset}
              style={{ maxWidth: 160 }}
            >
              Try Again
            </button>
          </div>
        )}
      </div>

      {/* History note */}
      <p style={{ color: 'var(--muted)', fontSize: '0.8rem', marginTop: '1.5rem', textAlign: 'center' }}>
        All requests are logged for audit. Rate limited to 3 requests per 10 minutes.
      </p>
    </>
  );
}
