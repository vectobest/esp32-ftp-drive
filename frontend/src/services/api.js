import axios from 'axios';

const TOKEN_KEY = 'esp32drive.token';

export const tokenStore = {
  get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  set: (t) => { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

const api = axios.create({ baseURL: '/api', timeout: 30000 });

api.interceptors.request.use((config) => {
  const t = tokenStore.get();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const body = err.response?.data;
    const e = new Error(
      body?.message ||
        (err.code === 'ECONNABORTED' ? 'The request timed out' : null) ||
        (!err.response ? 'Cannot reach the server. Is the backend running?' : `Request failed (${status})`)
    );
    e.status = status;
    e.code = body?.code;
    e.data = body?.data;
    if (status === 401 && !err.config?.url?.startsWith('/auth/login')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    return Promise.reject(e);
  }
);

export default api;
