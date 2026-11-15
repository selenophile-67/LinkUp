export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const buildQuery = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return;
    if (Array.isArray(v)) v.forEach((item) => q.append(k, item));
    else q.append(k, v);
  });
  const s = q.toString();
  return s ? `?${s}` : '';
};

const request = async (path, { method = 'GET', body, params, form } = {}) => {
  const res = await fetch(`/api${path}${buildQuery(params)}`, {
    method,
    credentials: 'include',
    headers: form ? undefined : body ? { 'Content-Type': 'application/json' } : undefined,
    body: form || (body ? JSON.stringify(body) : undefined),
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok || (payload && payload.success === false)) {
    throw new ApiError(payload?.message || `Request failed (${res.status})`, res.status, payload?.errors);
  }
  return payload;
};

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body, params) => request(path, { method: 'POST', body, params }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  upload: (file, kind = 'image') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    return request('/upload', { method: 'POST', form: fd, params: { kind } });
  },
};
