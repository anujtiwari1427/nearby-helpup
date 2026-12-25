import { GoogleLogin } from './GoogleLogin';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Mark } from './Neighborhood';

export function Login() {
  const { login, signup } = useAuth();
  const [params, setParams] = useSearchParams();
  const join = params.get('join') === '1';
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const field = 'mt-2 block w-full rounded-xl border border-slate-300 bg-white px-4 h-12 text-base dark:bg-slate-950 dark:border-slate-700';

  function finish() {
      const next = new URLSearchParams();
      for (const key of ['search', 'category']) {
        const item = params.get(key);
        if (item) next.set(key, item);
      }
      navigate(next.size ? '/home?' + next.toString() : '/home', { replace: true });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) || '').trim();
    const password = String(data.get('password') || '');
    setError('');
    if (!value('email') || (join && (!value('name') || !value('username')))) {
      setError('Please fill in all required fields.');
      return;
    }
    setBusy(true);
    try {
      if (join) {
        await signup({ email: value('email'), username: value('username'), name: value('name'), college: value('college'), password });
      } else {
        await login(value('email'), password);
      }
      finish();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not connect. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="min-h-dvh grid place-items-center px-4 py-8 bg-brand-50 text-slate-900 dark:bg-slate-950 dark:text-white">
    <section className="w-full max-w-md">
      <Link to="/" className="inline-flex items-center gap-2 mb-5 font-bold"><Mark/>Nearby HelpUp</Link>
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-brand-100 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
        <h1 className="text-3xl font-bold tracking-tight">{join ? 'Create an account' : 'Welcome back'}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 mb-6">{join ? 'Join your neighborhood to borrow and share.' : 'Sign in to continue to your neighborhood.'}</p>
        <GoogleLogin mobile={params.get('mobile') === '1'} finish={finish} disabled={busy} />
        {params.get('mobile') !== '1' && <form onSubmit={submit}>
        <fieldset disabled={busy} className="grid gap-4 text-sm font-medium min-w-0">
          {join && <>
            <label>Full name<input className={field} name="name" autoComplete="name" required /></label>
            <label>Username<input className={field} name="username" autoComplete="username" autoCapitalize="none" pattern="[a-zA-Z0-9_]{3,32}" title="Use 3–32 letters, numbers or underscores" required /></label>
            <label>College (optional)<input className={field} name="college" autoComplete="organization" /></label>
          </>}
          <label>{join ? 'Email' : 'Email or username'}<input name="email" className={field} autoCapitalize="none" type={join ? 'email' : 'text'} autoComplete={join ? 'email' : 'username'} required /></label>
          <div>
            <label htmlFor="password">Password {join && '(at least 8 characters)'}</label>
            <div className="relative">
              <input id="password" name="password" className={field + ' pr-20'} type={visible ? 'text' : 'password'} autoComplete={join ? 'new-password' : 'current-password'} minLength={join ? 8 : 1} required />
              <button className="absolute right-0 inset-y-0 px-4 text-brand-700 dark:text-brand-200" type="button" onClick={() => setVisible(!visible)}>{visible ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
          <button className="mt-2 h-12 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold disabled:opacity-60" type="submit" aria-live="polite">{busy ? 'Connecting…' : join ? 'Create account' : 'Sign in'}</button>
          <button type="button" className="min-h-11 text-brand-700 dark:text-brand-200 font-semibold" onClick={() => {
            const next = new URLSearchParams(params);
            if (join) next.delete('join'); else next.set('join', '1');
            setParams(next, { replace: true });
            setVisible(false);
            setError('');
          }}>{join ? 'Already a member? Sign in' : 'New here? Create an account'}</button>
        </fieldset>
        </form>}
      </div>
    </section>
  </main>;
}
