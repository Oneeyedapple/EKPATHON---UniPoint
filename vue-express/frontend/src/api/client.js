// Όλες οι κλήσεις στο backend περνούν από εδώ (όπως στην Ανάσα).
// Η κεφαλίδα X-Requested-With προστατεύει από CSRF (το backend την απαιτεί σε POST/PATCH/PUT).
const BASE = import.meta.env.VITE_API_BASE || '/api';

export class ApiError extends Error {
  constructor(code, status, data = {}) {
    super(code);
    this.name = 'ApiError';
    this.code = code; // κλειδί μετάφρασης, π.χ. 'errors.unknownPlace'
    this.status = status; // 0 = χωρίς σύνδεση
    this.data = data;
  }
  get offline() {
    return this.status === 0;
  }
}

async function request(method, path, { params, body } = {}) {
  const qs = params
    ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
    : '';
  const headers = { Accept: 'application/json', 'X-Requested-With': 'unipoint' };
  if (body !== undefined) headers['Content-Type'] = typeof body === 'string' ? 'text/csv' : 'application/json';
  let res;
  try {
    res = await fetch(BASE + path + (qs ? `?${qs}` : ''), {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('errors.offline', 0);
  }
  let data = null;
  const text = await res.text();
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    if (!res.ok) throw new ApiError(res.status >= 500 ? 'errors.server' : 'errors.invalid', res.status);
    return text;
  }
  if (!res.ok) throw new ApiError(data?.error || 'errors.server', res.status, data || {});
  return { data, status: res.status };
}

export const get = (path, params) => request('GET', path, { params }).then((r) => r.data ?? r);
export const post = (path, body = {}) => request('POST', path, { body });
export const patch = (path, body = {}) => request('PATCH', path, { body }).then((r) => r.data);
export const put = (path, body = {}) => request('PUT', path, { body }).then((r) => r.data);
export const apiBase = BASE;
export const del = (path) => request('DELETE', path).then((r) => r.data);
