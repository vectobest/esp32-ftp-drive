import api from './api';

export const deviceService = {
  status: () => api.get('/device/status', { timeout: 10000 }).then((r) => r.data.data),
  storage: () => api.get('/device/storage', { timeout: 10000 }).then((r) => r.data.data),
  info: () => api.get('/device/info').then((r) => r.data.data),
  config: () => api.get('/device/config').then((r) => r.data.data),
  updateConfig: (patch) => api.patch('/device/config', patch).then((r) => r.data),
};
