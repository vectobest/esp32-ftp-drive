import api from './api';

export const authService = {
  config: () => api.get('/auth/config').then((r) => r.data.data),
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data.data),
  register: (name, email, password) => api.post('/auth/register', { name, email, password }).then((r) => r.data.data),
  google: (credential) => api.post('/auth/google', { credential }).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data.user),
  logout: () => api.post('/auth/logout'),
  updateProfile: (name) => api.patch('/auth/me', { name }).then((r) => r.data.data.user),
  changePassword: (currentPassword, newPassword) =>
    api.post('/auth/password', { currentPassword, newPassword }).then((r) => r.data.data),
};
