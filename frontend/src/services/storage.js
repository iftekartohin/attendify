// Safe storage wrapper: localStorage can throw on some origins
// (e.g. a local file preview), so fall back to in-memory storage.
const memory = new Map();

const storage = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return memory.get(key) ?? null; }
  },
  set(key, value) {
    memory.set(key, value);
    try { localStorage.setItem(key, value); } catch { /* in-memory only */ }
  },
  remove(key) {
    memory.delete(key);
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  },
};

export default storage;
