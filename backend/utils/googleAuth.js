// Server-side verification of Google ID tokens (Google Identity Services).
// The browser sends the credential (ID token); we ask Google's tokeninfo
// endpoint to validate the signature, then check audience/issuer/expiry and
// that the email is verified. Client-supplied email/name are never trusted.

let verifierOverride = null; // tests inject a fake verifier here

async function verifyWithGoogle(idToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
  );
  if (!res.ok) throw new Error('invalid_token');
  const p = await res.json();
  const issOk = p.iss === 'accounts.google.com' || p.iss === 'https://accounts.google.com';
  const expOk = Number(p.exp) * 1000 > Date.now();
  const emailVerified = p.email_verified === true || p.email_verified === 'true';
  if (!issOk || !expOk || !emailVerified || p.aud !== clientId || !p.email || !p.sub) {
    throw new Error('invalid_token');
  }
  return { googleId: p.sub, email: String(p.email).toLowerCase(), name: p.name || '' };
}

async function verifyGoogleIdToken(idToken) {
  if (verifierOverride) return verifierOverride(idToken);
  return verifyWithGoogle(idToken);
}

module.exports = {
  verifyGoogleIdToken,
  _setVerifierForTests: (fn) => { verifierOverride = fn; },
};
