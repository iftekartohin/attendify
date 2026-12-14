import { useLanguage } from '../context/LanguageContext';

// "বাংলা | English" switcher shown on auth pages and in the app sidebar.
export default function LanguageToggle({ dark = false }) {
  const { lang, setLang } = useLanguage();
  const base = 'rounded-full px-3 py-1 text-sm font-semibold transition';
  const active = 'bg-amber-400 text-teal-950 shadow';
  const idle = dark ? 'text-teal-50 hover:bg-white/15' : 'text-teal-900 hover:bg-teal-50';
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-full p-1 ring-1 ${dark ? 'bg-white/10 ring-white/20' : 'bg-white ring-teal-100 shadow-sm'}`}
      role="group"
      aria-label="Language / ভাষা"
    >
      <button type="button" onClick={() => setLang('bn')} className={`${base} ${lang === 'bn' ? active : idle}`}>বাংলা</button>
      <span className={dark ? 'text-teal-200/60' : 'text-slate-300'}>|</span>
      <button type="button" onClick={() => setLang('en')} className={`${base} ${lang === 'en' ? active : idle}`}>English</button>
    </div>
  );
}
