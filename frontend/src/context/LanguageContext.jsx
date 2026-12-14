import { createContext, useCallback, useContext, useState } from 'react';
import storage from '../services/storage';
import bn from '../i18n/translations';

// Simple two-language support (English / Bangla) without a library.
// The English text is the translation key; anything missing from the
// Bangla dictionary falls back to English. Choice is saved in storage.
const LanguageContext = createContext({ lang: 'en', setLang: () => {}, t: (s) => s });

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => storage.get('attendify_lang') || 'en');

  const setLang = useCallback((next) => {
    setLangState(next);
    storage.set('attendify_lang', next);
  }, []);

  // t('Hello {name}', { name }) -> translated text with placeholders filled.
  const t = useCallback((text, vars) => {
    let out = lang === 'bn' ? (bn[text] ?? text) : text;
    if (vars) {
      for (const [key, value] of Object.entries(vars)) {
        out = out.replaceAll(`{${key}}`, String(value));
      }
    }
    return out;
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
