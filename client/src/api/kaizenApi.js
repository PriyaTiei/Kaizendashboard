const API_BASE = '/api';

async function request(path, options = {}, { skipUnauthorizedEvent = false } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    ...options,
  });
  const contentType = res.headers.get('content-type') || '';

  if (res.status === 401 && !skipUnauthorizedEvent) {
    window.dispatchEvent(new CustomEvent('kaizen:unauthorized'));
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      const errData = await res.json().catch(() => ({}));
      if (errData.error) message = errData.error;
    } else {
      const txt = await res.text().catch(() => '');
      if (txt && !txt.trim().startsWith('<')) {
        message = txt;
      } else if (res.status === 404) {
        message = 'API endpoint not found. Restart the backend server and try again.';
      }
    }
    throw new Error(message);
  }

  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

function toQueryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const authApi = {
  me() {
    return request('/auth/me', {}, { skipUnauthorizedEvent: true });
  },
  login(username, password) {
    return request(
      '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      },
      { skipUnauthorizedEvent: true }
    );
  },
  logout() {
    return request('/auth/logout', { method: 'POST' }, { skipUnauthorizedEvent: true });
  },
  changePassword(currentPassword, newPassword) {
    return request('/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },
};

export const kaizenApi = {
  getHealth() {
    return request('/health', {}, { skipUnauthorizedEvent: true });
  },
  getOptions() {
    return request('/kaizens/options');
  },
  getNextControlNo() {
    return request('/kaizens/next-control-no');
  },
  getStats(params = {}) {
    return request(`/kaizens/stats${toQueryString(params)}`);
  },
  list(params = {}) {
    return request(`/kaizens${toQueryString(params)}`);
  },
  create(data) {
    return request('/kaizens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  update(id, data) {
    return request(`/kaizens/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  patch(id, data) {
    return request(`/kaizens/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  remove(id) {
    return request(`/kaizens/${id}`, {
      method: 'DELETE',
    });
  },
  async downloadExcel(params = {}) {
    const res = await fetch(`${API_BASE}/kaizens/export${toQueryString(params)}`, {
      credentials: 'include',
    });
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('kaizen:unauthorized'));
    }
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to export Excel sheet');
    }
    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : 'Kaizen_Request_Monitoring_Sheet.xlsx';

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
  importExcel(file, mode = 'skip') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('mode', mode);
    return request('/kaizens/import', {
      method: 'POST',
      body: formData,
    });
  },
  uploadDrawing(id, file) {
    const formData = new FormData();
    formData.append('drawing', file);
    return request(`/kaizens/${id}/drawing`, {
      method: 'POST',
      body: formData,
    });
  },
  deleteDrawing(id) {
    return request(`/kaizens/${id}/drawing`, {
      method: 'DELETE',
    });
  },
  getDrawingUrl(id, version) {
    return `${API_BASE}/kaizens/${id}/drawing${version ? `?v=${encodeURIComponent(version)}` : ''}`;
  },
};

export const workDetailApi = {
  getOptions() {
    return request('/work-details/options');
  },
  getNextSlNo() {
    return request('/work-details/next-sl-no');
  },
  calculate(data) {
    return request('/work-details/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  getStats(params = {}) {
    return request(`/work-details/stats${toQueryString(params)}`);
  },
  getAnalytics(params = {}) {
    return request(`/work-details/analytics${toQueryString(params)}`);
  },
  list(params = {}) {
    return request(`/work-details${toQueryString(params)}`);
  },
  create(data) {
    return request('/work-details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  update(id, data) {
    return request(`/work-details/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  patch(id, data) {
    return request(`/work-details/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },
  remove(id) {
    return request(`/work-details/${id}`, {
      method: 'DELETE',
    });
  },
  async downloadExcel(params = {}) {
    const res = await fetch(`${API_BASE}/work-details/export${toQueryString(params)}`, {
      credentials: 'include',
    });
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('kaizen:unauthorized'));
    }
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Failed to export Work Details Excel sheet');
    }
    const blob = await res.blob();
    const disposition = res.headers.get('content-disposition') || '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : 'Kaizen_Work_Details_CR.xlsx';

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
