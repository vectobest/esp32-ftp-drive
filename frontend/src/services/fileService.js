import api from './api';

// FTP through the ESP32 is slow compared to a normal server; give listings room.
const LONG = { timeout: 60000 };

export const fileService = {
  list: (path) => api.get('/files', { params: { path }, ...LONG }).then((r) => r.data.data),
  details: (path) => api.get('/files/details', { params: { path } }).then((r) => r.data.data),
  search: (q) => api.get('/files/search', { params: { q }, timeout: 120000 }).then((r) => r.data.data),
  limits: () => api.get('/files/limits').then((r) => r.data.data),

  /** One file per request so each gets its own progress bar and failure state. */
  uploadFile: (file, destination, { onProgress, signal } = {}) => {
    const form = new FormData();
    form.append('path', destination);
    form.append('files', file, file.name);
    return api
      .post('/files/upload', form, {
        timeout: 0,
        signal,
        onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
      })
      .then((r) => r.data);
  },

  createFolder: (path, name) => api.post('/files/folder', { path, name }, LONG).then((r) => r.data),
  renameFile: (path, newName) => api.patch('/files/rename', { path, newName }, LONG).then((r) => r.data),
  deleteFiles: (paths) => api.delete('/files', { data: { paths }, timeout: 120000 }).then((r) => r.data),

  /** Signed, short-lived URL so the browser streams the file itself (no blob in memory). */
  link: (path, disposition = 'attachment') =>
    api.post('/files/link', { path, disposition }).then((r) => r.data.data.url),
  text: (path) => api.get('/files/text', { params: { path }, ...LONG }).then((r) => r.data.data),

  async download(path) {
    const url = await this.link(path, 'attachment');
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  },

  recent: () => api.get('/recent').then((r) => r.data.data),
  uploads: () => api.get('/uploads').then((r) => r.data.data),
  starred: () => api.get('/starred').then((r) => r.data.data),
  star: (path) => api.post('/starred', { path }).then((r) => r.data),
  unstar: (path) => api.delete('/starred/by-path', { params: { path } }).then((r) => r.data),

  trash: () => api.get('/trash', LONG).then((r) => r.data.data),
  restore: (ids) => api.post('/trash/restore', { ids }, { timeout: 120000 }).then((r) => r.data),
  deleteForever: (id) => api.delete(`/trash/${id}`, LONG).then((r) => r.data),
  emptyTrash: () => api.delete('/trash', { timeout: 300000 }).then((r) => r.data),
};
