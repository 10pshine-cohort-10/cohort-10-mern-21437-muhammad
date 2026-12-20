import { FormEvent, useState } from 'react';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/authContext';
import { ThemePreference, useTheme } from '../context/themeContext';
import { useToast } from '../context/toastContext';
import { errorMessage, fieldErrorsFrom, FieldErrors } from '../utils/errors';
import { formatDate } from '../utils/text';
import type { IconName } from '../components/Icon';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'system', label: 'System', icon: 'monitor' },
];

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { preference, setPreference } = useTheme();
  const toast = useToast();
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const dirty = name.trim() !== user.name || email.trim().toLowerCase() !== user.email;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    const next: FieldErrors = {};
    if (!name.trim()) next.name = 'Name is required';
    if (!email.trim()) next.email = 'Email is required';
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      await updateProfile(name.trim(), email.trim());
      toast.success('Profile updated');
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(errorMessage(err, 'Could not update your profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page narrow">
      <div className="page-head">
        <div>
          <p className="eyebrow">Account</p>
          <h1>Profile</h1>
        </div>
      </div>

      <form className="card profile-form" onSubmit={handleSubmit} noValidate aria-label="Edit profile">
        <div className="profile-top">
          <div className="avatar avatar-lg" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase() || '?'}
          </div>
          <p className="muted">Member since {formatDate(user.createdAt)}</p>
        </div>

        {formError && (
          <div className="alert alert-error" role="alert">
            <Icon name="alert" size={16} />
            {formError}
          </div>
        )}

        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" className="input" autoComplete="name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(errors.name)} />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={Boolean(errors.email)} />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" disabled={!dirty || saving} onClick={() => { setName(user.name); setEmail(user.email); setErrors({}); setFormError(''); }}>
            Reset
          </button>
          <button type="submit" className="btn btn-primary" disabled={!dirty || saving}>
            <Icon name="check" size={16} />
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <section className="card settings-card" aria-labelledby="appearance-heading">
        <div>
          <h2 id="appearance-heading">Appearance</h2>
          <p className="muted">System follows your device and switches by itself.</p>
        </div>
        <div className="segmented segmented-labelled" role="radiogroup" aria-label="Theme">
          {THEME_OPTIONS.map((option) => (
            <button key={option.value} type="button" role="radio" aria-checked={preference === option.value} className={preference === option.value ? 'is-active' : ''} onClick={() => setPreference(option.value)}>
              <Icon name={option.icon} size={15} />
              {option.label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
