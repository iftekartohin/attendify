import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import { roleHome } from '../services/roleHome';
import { useLanguage } from '../context/LanguageContext';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

// "Continue with Google" (Google Identity Services). Rendered only when
// VITE_GOOGLE_CLIENT_ID was configured at build time.
export default function GoogleSignInButton({ onError }) {
  const { t, lang } = useLanguage();
  const { googleLogin } = useAuth();
  const navigate = useNavigate();
  const btnRef = useRef(null);

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google?.accounts?.id || !btnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: async (response) => {
          try {
            const user = await googleLogin(response.credential);
            navigate(roleHome(user.role));
          } catch (err) { onError?.(getErrorMessage(err)); }
        },
      });
      btnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(btnRef.current, {
        type: 'standard', theme: 'outline', size: 'large',
        text: 'continue_with', shape: 'pill', width: 320,
        locale: lang === 'bn' ? 'bn' : 'en',
      });
    };
    if (window.google?.accounts?.id) { render(); return () => { cancelled = true; }; }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = render;
    script.onerror = () => onError?.(t('Google sign-in could not load. Check your internet connection.'));
    document.head.appendChild(script);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  if (!CLIENT_ID) return null;
  return (
    <div>
      <div className="my-1 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200" />{t('or')}<span className="h-px flex-1 bg-slate-200" />
      </div>
      <div ref={btnRef} className="flex justify-center" />
    </div>
  );
}
