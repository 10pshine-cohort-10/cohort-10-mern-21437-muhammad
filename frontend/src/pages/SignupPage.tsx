import { ChangeEvent, FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../context/authContext';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordInput } from '../components/PasswordInput';
import { errorMessage, fieldErrorsFrom, FieldErrors } from '../utils/errors';

interface Form {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

function validate(form: Form): FieldErrors {
  const errors: FieldErrors = {};
  if (form.name.trim().length < 2) errors.name = 'Name should be at least 2 characters';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address';
  if (form.password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[a-zA-Z]/.test(form.password) || !/\d/.test(form.password)) {
    errors.password = 'Use at least one letter and one number';
  }
  if (form.confirm !== form.password) errors.confirm = "Passwords don't match";
  return errors;
}

export default function SignupPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState<Form>({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof Form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError('');

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSubmitting(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate('/', { replace: true });
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(errorMessage(err));
      setSubmitting(false);
    }
  }

  const fields: { key: keyof Form; label: string; type: string; autoComplete: string }[] = [
    { key: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
    { key: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    { key: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
    { key: 'confirm', label: 'Confirm password', type: 'password', autoComplete: 'new-password' },
  ];

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It only takes a minute."
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="alert alert-error" role="alert">
            {formError}
          </div>
        )}

        {fields.map((f) => (
          <div className="field" key={f.key}>
            <label htmlFor={f.key}>{f.label}</label>
            {f.type === 'password' ? (
              <PasswordInput
                id={f.key}
                autoComplete={f.autoComplete}
                value={form[f.key]}
                onChange={update(f.key)}
                invalid={Boolean(errors[f.key])}
              />
            ) : (
              <input
                id={f.key}
                type={f.type}
                className="input"
                autoComplete={f.autoComplete}
                value={form[f.key]}
                onChange={update(f.key)}
                aria-invalid={Boolean(errors[f.key])}
              />
            )}
            {errors[f.key] && <span className="field-error">{errors[f.key]}</span>}
          </div>
        ))}

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Creating account…' : 'Sign up'}
        </button>
      </form>
    </AuthLayout>
  );
}
