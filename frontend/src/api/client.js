const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api$/, '');

async function request(path, options = {}) {
  const token = localStorage.getItem('vibe_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/api/auth/')) {
      localStorage.removeItem('vibe_token');
      localStorage.removeItem('vibe_user');
      window.dispatchEvent(new CustomEvent('vibe:auth-expired'));
    }
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/api/health'),
  signup: (payload) => request('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  getPosts: (page = 1, limit = 10, params = {}) => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (params.sort) qs.set('sort', params.sort);
    if (params.author) qs.set('author', params.author);
    if (params.authors?.length) qs.set('authors', params.authors.join(','));
    if (params.tag) qs.set('tag', params.tag);
    return request(`/api/posts?${qs.toString()}`);
  },
  getPost: (id) => request(`/api/posts/${id}`),
  createPost: (payload) => request('/api/posts', { method: 'POST', body: JSON.stringify(payload) }),
  updatePost: (id, payload) => request(`/api/posts/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  togglePin: (id) => request(`/api/posts/${id}/pin`, { method: 'PATCH' }),
  votePoll: (id, optionIndex) =>
    request(`/api/posts/${id}/poll/vote`, { method: 'PATCH', body: JSON.stringify({ optionIndex }) }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),
  toggleLike: (id) => request(`/api/posts/${id}/like`, { method: 'PATCH' }),
  addComment: (id, text) => request(`/api/posts/${id}/comment`, { method: 'POST', body: JSON.stringify({ text }) }),
  deleteComment: (postId, commentId) =>
    request(`/api/posts/${postId}/comments/${commentId}`, { method: 'DELETE' }),
  getLeaderboard: () => request('/api/users/leaderboard'),
  getProfile: (username) => request(`/api/users/${encodeURIComponent(username)}`),
  updateProfile: (payload) => request('/api/users/me', { method: 'PATCH', body: JSON.stringify(payload) }),
  toggleFollow: (username) =>
    request(`/api/users/${encodeURIComponent(username)}/follow`, { method: 'PATCH' }),
};
