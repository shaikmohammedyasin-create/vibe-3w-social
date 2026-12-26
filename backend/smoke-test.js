/**
 * Quick end-to-end API smoke test for vibe. backend.
 * Run while server is up: npm run test:smoke
 */
const BASE = (process.env.API_URL || 'http://localhost:5000').replace(/\/$/, '');

async function call(path, method = 'GET', body = null, token = null) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${data.message || 'error'}`);
  return data;
}

(async () => {
  console.log('Testing API at', BASE);
  const health = await call('/api/health');
  console.log('1. Health OK:', health.ok);

  const stamp = Date.now();
  const signup = await call('/api/auth/signup', 'POST', {
    username: `smoke_${stamp}`,
    email: `smoke_${stamp}@test.dev`,
    password: 'password123',
  });
  const token = signup.token;
  console.log('2. Signup OK:', signup.user.username);

  const created = await call('/api/posts', 'POST', {
    text: 'Smoke test post with poll #test',
    mood: 'Shipping',
    poll: { question: 'Ship today?', options: ['Yes', 'After tests'] },
  }, token);
  const postId = created.post._id;
  console.log('3. Create post + poll OK:', postId);

  await call(`/api/posts/${postId}/poll/vote`, 'PATCH', { optionIndex: 0 }, token);
  console.log('4. Poll vote OK');

  const liked = await call(`/api/posts/${postId}/like`, 'PATCH', null, token);
  const unliked = await call(`/api/posts/${postId}/like`, 'PATCH', null, token);
  if (liked.deltaPoints !== 5 || unliked.deltaPoints !== -5) throw new Error('Symmetric points check failed!');
  console.log('5. Atomic like/unlike +5/-5 OK');

  const commented = await call(`/api/posts/${postId}/comment`, 'POST', { text: 'Automated comment check' }, token);
  console.log('6. Comment OK:', commented.post.comments.length);

  await call(`/api/posts/${postId}`, 'PATCH', { text: 'Edited smoke post #test' }, token);
  await call(`/api/posts/${postId}/pin`, 'PATCH', null, token);
  console.log('7. Edit + Pin OK');

  await call('/api/users/me', 'PATCH', { bio: 'Automated smoke bio', bannerColor: '#d1fae5' }, token);
  console.log('8. Profile update OK');

  const sorted = await call('/api/posts?sort=liked&limit=5');
  console.log('9. Sorted feed OK:', sorted.posts.length);

  const deleted = await call(`/api/posts/${postId}`, 'DELETE', null, token);
  if (deleted.deltaPoints !== -100 || typeof deleted.points !== 'number') {
    throw new Error(`Expected delete points delta -100, got ${JSON.stringify(deleted)}`);
  }
  console.log('10. Cleanup delete & -100 points OK:', deleted.points);
  console.log('\nALL 10 SMOKE TESTS PASSED!');
})().catch((err) => {
  console.error('SMOKE TEST FAILED:', err.message);
  process.exit(1);
});
