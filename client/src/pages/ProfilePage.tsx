import { useState, useEffect, FormEvent } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useProfile } from '../hooks/useProfile';

export function ProfilePage() {
  const { user } = useAuth();
  const { profile, loading, updateProfile } = useProfile(user?.id);

  const [fullName, setFullName] = useState('');
  const [netflixEmail, setNetflixEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [saveMessage, setSaveMessage] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setNetflixEmail(profile.netflix_email || '');
    }
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveStatus('idle');

    const trimmedEmail = netflixEmail.trim().toLowerCase();

    if (!trimmedEmail) {
      setSaveStatus('error');
      setSaveMessage('Netflix email is required.');
      setSaving(false);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setSaveStatus('error');
      setSaveMessage('Please enter a valid email address.');
      setSaving(false);
      return;
    }

    const { error } = await updateProfile({
      full_name: fullName.trim() || null,
      netflix_email: trimmedEmail,
    });

    if (error) {
      setSaveStatus('error');
      setSaveMessage(error);
    } else {
      setSaveStatus('success');
      setSaveMessage('Profile saved successfully!');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '3rem' }}>
        <span className="spinner" style={{ width: 32, height: 32 }} />
      </div>
    );
  }

  return (
    <>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontFamily: 'Bebas Neue', fontSize: '2rem', letterSpacing: '0.05em' }}>
          PROFILE
        </h1>
        <p style={{ color: 'var(--muted)', fontSize: '0.875rem' }}>
          {user?.email}
        </p>
      </div>

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: '1.5rem' }}>Account Settings</h2>

        {saveStatus === 'success' && (
          <div className="alert alert-success" role="alert">{saveMessage}</div>
        )}
        {saveStatus === 'error' && (
          <div className="alert alert-error" role="alert">{saveMessage}</div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="fullName">Full Name</label>
            <input
              id="fullName"
              type="text"
              className="form-input"
              placeholder="John Doe"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="loginEmail">Login Email</label>
            <input
              id="loginEmail"
              type="email"
              className="form-input"
              value={user?.email || ''}
              readOnly
              aria-readonly="true"
            />
            <small style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
              Login email cannot be changed here.
            </small>
          </div>

          <div className="form-group" style={{ marginBottom: '1.5rem' }}>
            <label className="form-label" htmlFor="netflixEmail">Netflix Account Email *</label>
            <input
              id="netflixEmail"
              type="email"
              className="form-input"
              placeholder="your-netflix@example.com"
              value={netflixEmail}
              onChange={(e) => setNetflixEmail(e.target.value)}
              required
              autoComplete="off"
            />
            <small style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>
              The email associated with your Netflix account. OTP codes are fetched for this email.
            </small>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            aria-busy={saving}
            style={{ maxWidth: 200 }}
          >
            {saving ? <><span className="spinner" /> Saving…</> : 'Save Profile'}
          </button>
        </form>
      </div>
    </>
  );
}
