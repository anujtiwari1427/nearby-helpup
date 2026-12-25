import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError } from '../services/api';

type GoogleSdk = {
  initialize(options: {client_id: string, callback: (result: {credential: string}) => void}): void;
  renderButton(node: HTMLElement, options: Record<string, string | number>): void;
};

function sdk() {
  return (window as Window & {google?: {accounts?: {id?: GoogleSdk}}}).google?.accounts?.id;
}

let loading: Promise<GoogleSdk> | undefined;
function loadGoogle() {
  if (!loading) {
    loading = new Promise<GoogleSdk>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = () => {
        const google = sdk();
        if (google) resolve(google);
        else reject();
      };
      script.onerror = () => reject();
      document.head.appendChild(script);
    }).catch(error => { loading = undefined; throw error; });
  }
  return loading;
}

export function GoogleLogin({mobile, finish, disabled}: {mobile: boolean, finish: () => void, disabled: boolean}) {
  const {acceptSession} = useAuth();
  const container = useRef<HTMLDivElement>(null);
  const webview = /Android.*; wv\)/i.test(navigator.userAgent);
  const [checking, setChecking] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const callback = useRef<(credential: string) => void>(() => {});

  async function authenticate(credential: string, password?: string) {
    if (busy || disabled) return;
    setBusy(true);
    setError('');
    try {
      const result = webview ? await api.auth.exchangeCode(credential.trim().toLowerCase())
        : await api.auth.googleLogin(credential, mobile, password);
      if ('code' in result) {
        setCode(result.code);
      } else {
        await acceptSession(result.access_token);
        finish();
      }
      setPending('');
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 428) setPending(credential);
      setError(err instanceof Error ? err.message : 'Could not sign in. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { callback.current = credential => { void authenticate(credential); }; });
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    setChecking(true);
    api.auth.googleConfig(signal).then(async ({client_id}) => {
      if (signal.aborted || !client_id) return;
      if (!webview) {
        const google = await loadGoogle();
        if (signal.aborted || !container.current) return;
        google.initialize({client_id, callback: result => {
          if (!signal.aborted) callback.current(result.credential);
        }});
        google.renderButton(container.current, {
          theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill',
          width: Math.max(200, Math.min(360, container.current.clientWidth)),
        });
      }
      setEnabled(true);
    }).catch(() => {
      if (!signal.aborted && mobile) setError('Google sign-in is unavailable. Return to the app and use email.');
    }).finally(() => { if (!signal.aborted) setChecking(false); });
    return () => controller.abort();
  }, [mobile, webview]);

  useEffect(() => {
    if (!code) return;
    const timer = setTimeout(() => {
      setCode('');
      setCopied(false);
      setError('Code expired. Sign in again to request a new one.');
    }, 120000);
    return () => clearTimeout(timer);
  }, [code]);

  const button = 'w-full rounded-xl bg-brand-600 text-white px-4 py-3 font-semibold disabled:opacity-60';
  const input = 'w-full mt-2 mb-3 rounded-xl border border-slate-300 h-12 px-3 dark:bg-slate-900';
  return <section aria-label="Google sign-in" className="text-sm">
    <div ref={container} inert={disabled || busy} className={enabled && !pending && !code ? 'flex justify-center' : 'invisible h-0 overflow-hidden'} />
    {mobile && !enabled && !error && <p>{checking ? 'Loading Google sign-in…' : 'Google sign-in is unavailable. Return to the app and use email.'}</p>}
    {enabled && webview && <div>
      <a href={api.auth.googleBrowser} className="block text-center border rounded-full py-3 font-semibold">Continue with Google in browser</a>
      <details className="mt-3">
        <summary className="cursor-pointer py-2">Enter the code from your browser</summary>
        <form onSubmit={e => {
          e.preventDefault();
          void authenticate(String(new FormData(e.currentTarget).get('code')));
        }}>
          <input className={input} aria-label="One-time app code" name="code" required autoComplete="one-time-code" pattern="[0-9a-fA-F]{16}" maxLength={16} />
          <button className={button} disabled={busy}>Sign in to the app</button>
        </form>
      </details>
    </div>}
    {pending && <form onSubmit={e => {
      e.preventDefault();
      void authenticate(pending, String(new FormData(e.currentTarget).get('password')));
    }}>
      <label>Nearby HelpUp password<input required className={input} name="password" type="password" autoComplete="current-password" /></label>
      <button className={button} disabled={busy}>Link my Google account</button>
      <button className="py-3 w-full" type="button" disabled={busy} onClick={() => { setPending(''); setError(''); }}>Cancel</button>
    </form>}
    {code && <div className="space-y-4">
      <p>Return to Nearby HelpUp and enter this code within two minutes. Never share it with anyone.</p>
      <code className="block select-all text-lg text-center">{code}</code>
      <button type="button" className={button} onClick={async () => {
        try { await navigator.clipboard.writeText(code); setCopied(true); }
        catch { setError('Select and copy the code above.'); }
      }}>{copied ? 'Copied' : 'Copy code'}</button>
    </div>}
    {busy && <p role="status" className="py-2">Signing in…</p>}
    {error && <p role="alert" className="py-2 text-rose-700 dark:text-rose-300">{error}</p>}
    {enabled && !mobile && <div className="flex gap-3 my-5 items-center text-slate-500"><hr className="flex-1" />or use email<hr className="flex-1" /></div>}
  </section>;
}
