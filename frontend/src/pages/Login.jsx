import { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import GoogleButton from '../components/common/GoogleButton';
import { HERO_VIDEO, prefersReducedMotion } from './heroMedia';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ id, label, error, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-ink">{label}</label>
      {children}
      {error && <p className="mt-1.5 text-[12.5px] text-bad">{error}</p>}
    </div>
  );
}

const inputCls = (bad) =>
  `h-12 w-full rounded-full border bg-white px-5 text-[15px] text-ink outline-none transition-colors placeholder:text-faint ${
    bad ? 'border-bad' : 'border-line focus:border-ink/60'
  }`;

/** Log in / Sign up with email + password, or continue with Google. */
export default function Login() {
  const { user, login, register, loginWithGoogle } = useAuth();
  const [params, setParams] = useSearchParams();
  const [config, setConfig] = useState(null);
  const [mode, setMode] = useState(params.get('mode') === 'signup' ? 'signup' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [touched, setTouched] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'form' | 'google'
  const [reduced] = useState(prefersReducedMotion);

  useEffect(() => {
    authService.config().then((c) => {
      setConfig(c);
      if (c.firstUser) setMode('signup');
    }).catch((e) => setError(e.message));
  }, []);

  if (user) return <Navigate to="/drive" replace />;

  const signup = mode === 'signup';
  const switchMode = (m) => {
    setMode(m);
    setError(null);
    setTouched({});
    setParams(m === 'signup' ? { mode: 'signup' } : {}, { replace: true });
  };

  const problems = {
    name: signup && !form.name.trim() ? 'Enter your name' : null,
    email: !form.email.trim() ? 'Enter your email' : !EMAIL.test(form.email.trim()) ? 'Enter a valid email address' : null,
    password: !form.password ? 'Enter your password' : signup && form.password.length < 8 ? 'Use at least 8 characters' : null,
  };
  const show = (k) => (touched[k] ? problems[k] : null);
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setError(null); };

  const submit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true });
    if (Object.values(problems).some(Boolean)) return;
    setBusy('form');
    setError(null);
    try {
      if (signup) await register(form.name.trim(), form.email.trim(), form.password);
      else await login(form.email.trim(), form.password);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  };

  const onGoogle = async (credential) => {
    setBusy('google');
    setError(null);
    try { await loginWithGoogle(credential); }
    catch (err) { setError(err.message); }
    finally { setBusy(null); }
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Left: the landing page footage */}
      <aside className="relative hidden w-1/2 overflow-hidden bg-night lg:block">
        <video className="absolute inset-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay={!reduced} muted loop playsInline preload="auto" aria-hidden="true" />
        <div className="absolute inset-0 bg-gradient-to-t from-white/75 via-white/10 to-white/40" />
        <div className="relative z-10 flex h-full flex-col justify-between p-10">
          <Link to="/" className="font-display text-[30px] leading-none tracking-[-0.6px] text-ink">
            ESP32 Drive<sup className="ml-0.5 align-super text-[13px]">®</sup>
          </Link>
          <p className="fade-rise max-w-[440px] font-display text-[40px] leading-[1.02] tracking-[-1.2px] text-ink">
            Every file stays on <em className="not-italic text-muted">your</em> card, on <em className="not-italic text-muted">your</em> Wi-Fi.
          </p>
        </div>
      </aside>

      {/* Right: form */}
      <main className="flex flex-1 flex-col px-6 py-6 sm:px-12">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-[26px] leading-none tracking-[-0.5px] text-ink lg:invisible">
            ESP32 Drive<sup className="ml-0.5 align-super text-[11px]">®</sup>
          </Link>
          <Link to="/" className="pill-hover inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14px] font-medium text-ink hover:bg-hover">
            <ArrowLeft size={15} /> Home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <h1 key={mode} className="hero-title fade-rise font-display text-[56px] text-ink">
            {signup ? 'Create account' : 'Log in'}
          </h1>
          <p className="fade-rise delay-200 mt-4 text-[16px] leading-[1.625] text-muted">
            {config?.firstUser
              ? 'No one has an account yet. The first account becomes the admin of this drive.'
              : signup
                ? 'Enter your details to get access to the drive.'
                : 'Welcome back. Enter your details to open your drive.'}
          </p>

          <form onSubmit={submit} noValidate className="fade-rise delay-400 mt-9 space-y-4">
            {signup && (
              <Field id="name" label="Full name" error={show('name')}>
                <input id="name" autoComplete="name" placeholder="Your name" className={inputCls(show('name'))}
                  value={form.name} onChange={set('name')} onBlur={() => setTouched({ ...touched, name: true })} />
              </Field>
            )}
            <Field id="email" label="Email" error={show('email')}>
              <input id="email" type="email" autoComplete="email" placeholder="you@example.com" className={inputCls(show('email'))}
                value={form.email} onChange={set('email')} onBlur={() => setTouched({ ...touched, email: true })} />
            </Field>
            <Field id="password" label="Password" error={show('password')}>
              <div className="relative">
                <input id="password" type={showPw ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'}
                  placeholder={signup ? 'At least 8 characters' : 'Your password'} className={`${inputCls(show('password'))} pr-14`}
                  value={form.password} onChange={set('password')} onBlur={() => setTouched({ ...touched, password: true })} />
                <button type="button" onClick={() => setShowPw((v) => !v)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-2 text-faint hover:bg-hover hover:text-ink"
                  aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </Field>

            {error && <p className="rounded-2xl bg-[#fef2f2] px-5 py-3 text-[13.5px] leading-snug text-bad" role="alert">{error}</p>}

            <button type="submit" disabled={!!busy}
              className="pill-hover mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black text-[15px] font-medium text-white disabled:opacity-60">
              {busy === 'form' && <LoaderCircle size={17} className="animate-spin" />}
              {signup ? 'Create account' : 'Log in'}
            </button>
          </form>

          {config?.googleClientId && (
            <div className="fade-rise delay-600">
              <div className="my-6 flex items-center gap-4 text-[12.5px] text-faint">
                <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
              </div>
              <div className={busy ? 'pointer-events-none opacity-60' : ''}>
                <GoogleButton clientId={config.googleClientId} onCredential={onGoogle} onError={(e) => setError(e.message)}
                  size="large" text={signup ? 'signup_with' : 'continue_with'} width={400} />
              </div>
            </div>
          )}

          <p className="fade-rise delay-600 mt-8 text-center text-[14px] text-muted">
            {signup ? (
              <>Already have an account?{' '}
                <button type="button" onClick={() => switchMode('login')} className="font-medium text-ink underline underline-offset-4 hover:opacity-70">Log in</button>
              </>
            ) : config?.signupOpen ? (
              <>New here?{' '}
                <button type="button" onClick={() => switchMode('signup')} className="font-medium text-ink underline underline-offset-4 hover:opacity-70">Create an account</button>
              </>
            ) : (
              <>No account? Ask the drive owner for access{config?.googleClientId ? ', or continue with an allowed Google account' : ''}.</>
            )}
          </p>
        </div>

        <p className="text-[12px] text-faint">Files are stored on the ESP32-S3's microSD card, not in the cloud.</p>
      </main>
    </div>
  );
}
