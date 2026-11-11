import { useEffect, useRef, useState } from 'react';

const GSI_SRC = 'https://accounts.google.com/gsi/client';
let gsiPromise = null;

/** Load Google Identity Services once per page. */
function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GSI_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve(window.google);
      s.onerror = () => { gsiPromise = null; reject(new Error('Could not load Google sign-in. Check your internet connection.')); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

/** Signs out of Google's auto-select so the next visit shows the account chooser. */
export function googleSignOutHint() {
  try { window.google?.accounts?.id?.disableAutoSelect(); } catch { /* not loaded */ }
}

/**
 * Renders Google's official "Sign in with Google" button. onCredential receives the ID token
 * (a JWT signed by Google) which the backend verifies; we never see the user's Google password.
 */
export default function GoogleButton({
  clientId, onCredential, onError, text = 'continue_with',
  theme = 'filled_black', shape = 'pill', size = 'large', width, align = 'center',
}) {
  const box = useRef(null);
  const cb = useRef(onCredential);
  cb.current = onCredential;
  const [failed, setFailed] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadGsi()
      .then((google) => {
        if (cancelled || !box.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => cb.current(resp.credential),
          ux_mode: 'popup',
          use_fedcm_for_prompt: true,
        });
        google.accounts.id.renderButton(box.current, {
          type: 'standard', theme, size, shape, text, logo_alignment: 'left',
          // Never wider than the space available (Google renders a fixed-width iframe).
          ...(width ? { width: Math.max(200, Math.min(width, box.current.parentElement?.clientWidth || width)) } : {}),
        });
      })
      .catch((e) => { if (!cancelled) { setFailed(e.message); onError?.(e); } });
    return () => { cancelled = true; };
  }, [clientId, text, theme, shape, size, width]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <p className="text-[12.5px] text-muted">{failed}</p>;
  return <div ref={box} className={`pill-hover flex min-h-[40px] ${align === 'center' ? 'justify-center' : 'justify-start'}`} />;
}
