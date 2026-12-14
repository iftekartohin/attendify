import React from 'react';
import storage from '../services/storage';

// Last-resort guard: a render crash must never leave a pure blank page.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    // Keep the error visible in the console for debugging.
    console.error('Attendify render error:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const bn = storage.get('attendify_lang') === 'bn';
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#fffbeb', fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 440, textAlign: 'center', background: '#fff', borderRadius: 16, padding: 28, boxShadow: '0 10px 30px rgba(0,0,0,.08)' }}>
          <div style={{ fontSize: 40 }}>⚠️</div>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '10px 0' }}>
            {bn ? 'কিছু একটা সমস্যা হয়েছে' : 'Something went wrong'}
          </h1>
          <p style={{ color: '#475569', marginBottom: 18 }}>
            {bn
              ? 'পেজটা লোড হতে পারেনি। Reload করলেই সাধারণত ঠিক হয়ে যায়।'
              : 'This page could not load. Reloading usually fixes it.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ background: '#0f766e', color: '#fff', border: 0, borderRadius: 10, padding: '10px 22px', fontWeight: 700, cursor: 'pointer' }}
          >
            {bn ? 'Reload করুন' : 'Reload page'}
          </button>
        </div>
      </div>
    );
  }
}
