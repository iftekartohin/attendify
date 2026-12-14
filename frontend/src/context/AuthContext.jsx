import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import storage from '../services/storage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(storage.get('attendify_user')); } catch { return null; }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = storage.get('attendify_token');
    if (!token) { setLoading(false); return; }
    api.get('/auth/me')
      .then(({ data }) => { setUser(data.user); storage.set('attendify_user', JSON.stringify(data.user)); })
      .catch(() => { storage.remove('attendify_token'); storage.remove('attendify_user'); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  const saveAuth = (data) => {
    storage.set('attendify_token', data.token);
    storage.set('attendify_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const login = async (email, password) => saveAuth((await api.post('/auth/login', { email, password })).data);
  const register = async (name, email, password, studentId, role = 'student', teacherId = '', managerId = '') => saveAuth((await api.post('/auth/register', { name, email, password, studentId, teacherId, managerId, role })).data);
  const googleLogin = async (idToken) => saveAuth((await api.post('/auth/google', { idToken })).data);
  const logout = () => {
    storage.remove('attendify_token');
    storage.remove('attendify_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, register, googleLogin, logout, setUser: (u) => { storage.set('attendify_user', JSON.stringify(u)); setUser(u); } }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
