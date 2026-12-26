import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api/client';
import { getAvatar, getPastelColor } from './utils/avatars';
import AuthModal from './components/AuthModal';
import CreatePost from './components/CreatePost';
import PostCard from './components/PostCard';
import {
  IconBookmark,
  IconHome,
  IconLogOut,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
  IconUser,
  IconX,
} from './components/Icons';

const BUILDERS = ['yasin_dev', 'ananya_ui', 'arjun_mern', 'priya_builds'];

function launchConfetti() {
  const colors = ['#7c5cff', '#ff7ab6', '#ffb703', '#2ec4b6', '#4ea8de'];
  for (let i = 0; i < 18; i += 1) {
    const el = document.createElement('span');
    el.className = 'confetti-dot';
    el.style.left = `${45 + Math.random() * 10}vw`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--tx', `${(Math.random() - 0.5) * 260}px`);
    el.style.setProperty('--ty', `${-80 - Math.random() * 140}px`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }
}

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vibe_user') || 'null');
    } catch {
      return null;
    }
  });
  const [posts, setPosts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, hasMore: false });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [tab, setTab] = useState('all'); // all | saved | mine
  const [search, setSearch] = useState('');
  const [activeAuthor, setActiveAuthor] = useState('');
  const [savedIds, setSavedIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('vibe_saved') || '[]');
    } catch {
      return [];
    }
  });
  const [theme, setTheme] = useState(() => localStorage.getItem('vibe_theme') || 'light');
  const [heroDismissed, setHeroDismissed] = useState(
    () => localStorage.getItem('vibe_hero_dismissed') === '1'
  );
  const [likesModal, setLikesModal] = useState(null); // string[] | null
  const [profileUser, setProfileUser] = useState(null); // username | null
  const [deleteTarget, setDeleteTarget] = useState(null); // post | null
  const [lightbox, setLightbox] = useState(null); // image src | null
  const [toast, setToast] = useState('');

  const composerRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('vibe_theme', theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setLikesModal(null);
        setProfileUser(null);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadPosts = useCallback(
    async (page = 1, append = false) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      try {
        const data = await api.getPosts(page, 6);
        setPosts((prev) => (append ? [...prev, ...(data.posts || [])] : data.posts || []));
        setPagination(data.pagination || { page, total: 0, hasMore: false });
      } catch (err) {
        showToast(err.message || 'Could not load feed.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    loadPosts(1, false);
  }, [loadPosts]);

  function updateUserPoints(newPoints) {
    if (typeof newPoints !== 'number') return;
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, points: newPoints };
      localStorage.setItem('vibe_user', JSON.stringify(updated));
      return updated;
    });
  }

  async function handleAuth(mode, payload) {
    setAuthLoading(true);
    try {
      const data = mode === 'signup' ? await api.signup(payload) : await api.login(payload);
      localStorage.setItem('vibe_token', data.token);
      localStorage.setItem('vibe_user', JSON.stringify(data.user));
      setUser(data.user);
      showToast(`Welcome, @${data.user.username}!`);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('vibe_token');
    localStorage.removeItem('vibe_user');
    setUser(null);
    if (tab === 'mine') setTab('all');
    showToast('Signed out');
  }

  function requireAuth() {
    setAuthMode('login');
    setAuthOpen(true);
  }

  async function handleCreatePost(payload) {
    const data = await api.createPost(payload);
    setPosts((prev) => [data.post, ...prev]);
    setPagination((prev) => ({ ...prev, total: (prev.total || 0) + 1 }));
    updateUserPoints(data.points);
    launchConfetti();
    showToast('Vibe published! (+100 pts)');
  }

  async function handleEditPost(id, payload) {
    try {
      const data = await api.updatePost(id, payload);
      setPosts((prev) => prev.map((p) => (p._id === id ? data.post : p)));
      showToast('Post updated');
      return true;
    } catch (err) {
      showToast(err.message || 'Update failed.');
      return false;
    }
  }

  async function confirmDeletePost() {
    if (!deleteTarget) return;
    try {
      const data = await api.deletePost(deleteTarget._id);
      setPosts((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      setPagination((prev) => ({ ...prev, total: Math.max(0, (prev.total || 1) - 1) }));
      updateUserPoints(data.points);
      setDeleteTarget(null);
      showToast('Post deleted (−100 pts)');
    } catch (err) {
      showToast(err.message || 'Delete failed.');
    }
  }

  async function handleToggleLike(id) {
    if (!user) return requireAuth();
    try {
      const data = await api.toggleLike(id);
      setPosts((prev) => prev.map((p) => (p._id === id ? data.post : p)));
      updateUserPoints(data.points);
      showToast(data.deltaPoints > 0 ? 'Liked! (+5 pts)' : 'Like removed (−5 pts)');
    } catch (err) {
      showToast(err.message || 'Could not update like.');
    }
  }

  function handleToggleSave(id) {
    setSavedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('vibe_saved', JSON.stringify(next));
      showToast(exists ? 'Removed from saved' : 'Saved to bookmarks');
      return next;
    });
  }

  async function handleAddComment(id, text) {
    if (!user) {
      requireAuth();
      return false;
    }
    try {
      const data = await api.addComment(id, text);
      setPosts((prev) => prev.map((p) => (p._id === id ? data.post : p)));
      updateUserPoints(data.points);
      showToast('Comment added (+5 pts)');
      return true;
    } catch (err) {
      showToast(err.message || 'Could not add comment.');
      return false;
    }
  }

  async function handleDeleteComment(postId, commentId) {
    try {
      const data = await api.deleteComment(postId, commentId);
      setPosts((prev) => prev.map((p) => (p._id === postId ? data.post : p)));
      showToast('Comment removed');
    } catch (err) {
      showToast(err.message || 'Could not delete comment.');
    }
  }

  function handleShare(post) {
    const snippet = `"${(post.text || 'Check out this vibe').slice(0, 80)}" — @${post.username}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(snippet).catch(() => {});
    }
    showToast('Copied post link snippet');
  }

  function focusComposer() {
    if (!user) return requireAuth();
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => composerRef.current?.focus(), 250);
  }

  const publishedToday = useMemo(() => {
    const todayStr = new Date().toDateString();
    return posts.filter((p) => new Date(p.createdAt).toDateString() === todayStr).length;
  }, [posts]);

  const trendingTags = useMemo(() => {
    const counts = {};
    posts.forEach((p) => {
      (p.tags || []).forEach((t) => {
        counts[t] = (counts[t] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (tab === 'saved' && !savedIds.includes(p._id)) return false;
      if (tab === 'mine' && (!user || p.username !== user.username)) return false;
      if (activeAuthor && p.username !== activeAuthor) return false;
      if (q) {
        const hay = `${p.username} ${p.text || ''} ${p.mood || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, tab, savedIds, user, activeAuthor, search]);

  const profileStats = useMemo(() => {
    if (!profileUser) return null;
    const authored = posts.filter((p) => p.username === profileUser);
    const likesReceived = authored.reduce((sum, p) => sum + (p.likes?.length || 0), 0);
    return { authored, likesReceived };
  }, [profileUser, posts]);

  return (
    <div className="layout-shell">
      {toast && <div className="toast">{toast}</div>}

      {/* Left Desktop Navigation Rail */}
      <aside className="left-rail">
        <div className="brand">
          <span className="brand-dot" />
          <span>vibe.</span>
        </div>

        <nav className="rail-nav">
          <button
            className={`rail-link ${tab === 'all' && !activeAuthor ? 'active' : ''}`}
            onClick={() => {
              setTab('all');
              setActiveAuthor('');
              setSearch('');
            }}
          >
            <IconHome /> <span>Home feed</span>
          </button>
          <button className={`rail-link ${tab === 'saved' ? 'active' : ''}`} onClick={() => setTab('saved')}>
            <IconBookmark /> <span>Saved ({savedIds.length})</span>
          </button>
          <button
            className={`rail-link ${tab === 'mine' ? 'active' : ''}`}
            onClick={() => (user ? setTab('mine') : requireAuth())}
          >
            <IconUser /> <span>My posts</span>
          </button>
          <button className="rail-link" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
            {theme === 'light' ? <IconMoon /> : <IconSun />}
            <span>{theme === 'light' ? 'Soft dark' : 'Crisp light'}</span>
          </button>
        </nav>

        <button className="btn-primary full-width" onClick={focusComposer}>
          <IconPlus size={16} /> <span>New vibe</span>
        </button>

        <div className="rail-account">
          {user ? (
            <>
              <div className="account-mini" onClick={() => setProfileUser(user.username)}>
                {getAvatar(user.username) ? (
                  <img className="avatar-sm" src={getAvatar(user.username)} alt={user.username} />
                ) : (
                  <div
                    className="avatar-sm avatar-fallback"
                    style={{ background: getPastelColor(user.username) }}
                  >
                    {user.username[0].toUpperCase()}
                  </div>
                )}
                <div className="account-meta">
                  <strong>@{user.username}</strong>
                  <span>{user.points ?? 50} pts</span>
                </div>
              </div>
              <button className="icon-subtle-btn" title="Sign out" onClick={handleLogout}>
                <IconLogOut />
              </button>
            </>
          ) : (
            <button className="btn-soft full-width" onClick={requireAuth}>
              Sign in / Join
            </button>
          )}
        </div>
      </aside>

      {/* Center Feed Column */}
      <main className="feed-column">
        <header className="mobile-topbar">
          <div className="brand">
            <span className="brand-dot" />
            <span>vibe.</span>
          </div>
          <div className="mobile-topbar-actions">
            <button
              className="icon-circle-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
            </button>
            {user ? (
              <button className="profile-pill" onClick={() => setProfileUser(user.username)}>
                {getAvatar(user.username) && (
                  <img src={getAvatar(user.username)} alt={user.username} />
                )}
                <span className="pts-chip">{user.points ?? 50} pts</span>
              </button>
            ) : (
              <button className="btn-primary btn-xs" onClick={requireAuth}>
                Sign in
              </button>
            )}
          </div>
        </header>

        {/* Horizontal Stories / Active Builders strip */}
        <section className="stories-strip" aria-label="Active builders">
          <button
            className={`story-item ${activeAuthor === '' ? 'active' : ''}`}
            onClick={() => setActiveAuthor('')}
          >
            <div className="story-ring all">
              <div className="story-all-inner">All</div>
            </div>
            <span>Everyone</span>
          </button>
          {BUILDERS.map((name) => (
            <button
              key={name}
              className={`story-item ${activeAuthor === name ? 'active' : ''}`}
              onClick={() => setActiveAuthor((prev) => (prev === name ? '' : name))}
            >
              <div className="story-ring">
                <img src={getAvatar(name)} alt={name} />
              </div>
              <span>{name.split('_')[0]}</span>
            </button>
          ))}
        </section>

        {/* Dismissible Hero Mascot Card */}
        {!heroDismissed && (
          <section className="hero-card">
            <button
              className="hero-dismiss"
              aria-label="Dismiss banner"
              onClick={() => {
                setHeroDismissed(true);
                localStorage.setItem('vibe_hero_dismissed', '1');
              }}
            >
              <IconX size={15} />
            </button>
            <div className="hero-art-wrap">
              <img src="/assets/hero-clouds.png" alt="Friendly cloud mascots" />
            </div>
            <div className="hero-body">
              <h1>Share the vibe</h1>
              <p>A calm, playful social feed for builders — post updates, tag moods, and cheer your crew.</p>
              <div className="hero-avatars">
                {BUILDERS.map((b) => (
                  <img key={b} src={getAvatar(b)} alt={b} />
                ))}
                <span className="hero-count">{publishedToday} posted today</span>
              </div>
              <button className="btn-primary" onClick={focusComposer}>
                <IconPlus size={16} /> <span>Create a vibe</span>
              </button>
            </div>
          </section>
        )}

        {/* Composer */}
        <CreatePost
          user={user}
          onCreate={handleCreatePost}
          onRequireAuth={requireAuth}
          textareaRef={composerRef}
        />

        {/* Search & Segmented Tabs */}
        <section className="controls-card">
          <div className="search-box">
            <IconSearch />
            <input
              type="text"
              placeholder="Search posts, @users, moods, or #tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {(search || activeAuthor) && (
              <button
                className="icon-subtle-btn"
                onClick={() => {
                  setSearch('');
                  setActiveAuthor('');
                }}
              >
                <IconX size={14} />
              </button>
            )}
          </div>
          <div className="seg-tabs">
            <button className={`seg-tab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>
              All vibes
            </button>
            <button className={`seg-tab ${tab === 'saved' ? 'active' : ''}`} onClick={() => setTab('saved')}>
              Saved
            </button>
            <button
              className={`seg-tab ${tab === 'mine' ? 'active' : ''}`}
              onClick={() => (user ? setTab('mine') : requireAuth())}
            >
              Mine
            </button>
          </div>
        </section>

        {/* Feed List / Skeletons */}
        {loading ? (
          <div className="skeleton-list">
            {[1, 2].map((k) => (
              <div key={k} className="skeleton-card">
                <div className="sk-row">
                  <div className="sk-circle" />
                  <div className="sk-lines">
                    <div className="sk-line short" />
                    <div className="sk-line tiny" />
                  </div>
                </div>
                <div className="sk-line" />
                <div className="sk-line med" />
                <div className="sk-box" />
              </div>
            ))}
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="empty-card">
            <h3>No vibes match yet</h3>
            <p className="muted-sub">Try clearing your filters or publish a fresh update.</p>
          </div>
        ) : (
          filteredPosts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              currentUser={user}
              saved={savedIds.includes(post._id)}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onAddComment={handleAddComment}
              onDeleteComment={handleDeleteComment}
              onEditPost={handleEditPost}
              onDeletePost={setDeleteTarget}
              onTagClick={(tag) => setSearch(tag)}
              onOpenLikes={setLikesModal}
              onOpenProfile={setProfileUser}
              onOpenImage={setLightbox}
              onShare={handleShare}
            />
          ))
        )}

        {/* Load more pagination */}
        {!loading && pagination.hasMore && tab === 'all' && !search && !activeAuthor && (
          <button
            className="load-more-btn"
            disabled={loadingMore}
            onClick={() => loadPosts(pagination.page + 1, true)}
          >
            {loadingMore ? 'Loading more...' : 'Load more vibes'}
          </button>
        )}
      </main>

      {/* Right Desktop Insights Rail */}
      <aside className="right-rail">
        <div className="side-card">
          <h3>Today's pulse</h3>
          <div className="stats-grid">
            <div className="stat-tile lavender">
              <span className="stat-label">Today</span>
              <strong>{publishedToday}</strong>
            </div>
            <div className="stat-tile mint">
              <span className="stat-label">Total</span>
              <strong>{pagination.total || posts.length}</strong>
            </div>
            <div className="stat-tile sky">
              <span className="stat-label">Saved</span>
              <strong>{savedIds.length}</strong>
            </div>
          </div>
        </div>

        <div className="side-card">
          <h3>Trending tags</h3>
          <div className="tag-cloud">
            {trendingTags.length === 0 ? (
              <span className="muted-sub">Tags appear as you post.</span>
            ) : (
              trendingTags.map(([tag, count]) => (
                <button
                  key={tag}
                  className={`tag-pill ${search.toLowerCase() === tag ? 'active' : ''}`}
                  onClick={() => setSearch((prev) => (prev.toLowerCase() === tag ? '' : tag))}
                >
                  <span>{tag}</span>
                  <small>{count}</small>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="side-card">
          <h3>Active builders</h3>
          <div className="builder-list">
            {BUILDERS.map((name) => (
              <button key={name} className="builder-row" onClick={() => setProfileUser(name)}>
                <img className="avatar-sm" src={getAvatar(name)} alt={name} />
                <span>@{name}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Mobile Floating Pill Bottom Dock */}
      <nav className="bottom-dock">
        <button className={`dock-btn ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>
          <IconHome size={16} /> Feed
        </button>
        <button className="dock-btn create" onClick={focusComposer}>
          <IconPlus size={16} /> Post
        </button>
        <button className={`dock-btn ${tab === 'saved' ? 'active' : ''}`} onClick={() => setTab('saved')}>
          <IconBookmark size={16} /> Saved
        </button>
      </nav>

      {/* Auth Modal */}
      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onAuth={handleAuth}
        loading={authLoading}
      />

      {/* Liked By Modal */}
      {likesModal && (
        <div className="modal-backdrop" onClick={() => setLikesModal(null)}>
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Liked by ({likesModal.length})</h2>
              <button className="icon-circle-btn" onClick={() => setLikesModal(null)}>
                <IconX />
              </button>
            </div>
            <div className="likes-list">
              {likesModal.map((uname) => (
                <button
                  key={uname}
                  className="like-user-row"
                  onClick={() => {
                    setLikesModal(null);
                    setProfileUser(uname);
                  }}
                >
                  {getAvatar(uname) ? (
                    <img className="avatar-sm" src={getAvatar(uname)} alt={uname} />
                  ) : (
                    <div
                      className="avatar-sm avatar-fallback"
                      style={{ background: getPastelColor(uname) }}
                    >
                      {uname[0].toUpperCase()}
                    </div>
                  )}
                  <strong>@{uname}</strong>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Profile Drawer/Modal */}
      {profileUser && profileStats && (
        <div className="modal-backdrop" onClick={() => setProfileUser(null)}>
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="profile-modal-head">
                {getAvatar(profileUser) ? (
                  <img className="avatar-lg" src={getAvatar(profileUser)} alt={profileUser} />
                ) : (
                  <div
                    className="avatar-lg avatar-fallback"
                    style={{ background: getPastelColor(profileUser) }}
                  >
                    {profileUser[0].toUpperCase()}
                  </div>
                )}
                <div>
                  <h2>@{profileUser}</h2>
                  <p className="muted-sub">Builder on vibe.</p>
                </div>
              </div>
              <button className="icon-circle-btn" onClick={() => setProfileUser(null)}>
                <IconX />
              </button>
            </div>
            <div className="stats-grid">
              <div className="stat-tile lavender">
                <span className="stat-label">Posts</span>
                <strong>{profileStats.authored.length}</strong>
              </div>
              <div className="stat-tile pink">
                <span className="stat-label">Likes</span>
                <strong>{profileStats.likesReceived}</strong>
              </div>
              {user && user.username === profileUser && (
                <div className="stat-tile amber">
                  <span className="stat-label">Points</span>
                  <strong>{user.points ?? 50}</strong>
                </div>
              )}
            </div>
            <div className="profile-posts-list">
              {profileStats.authored.map((p) => (
                <div key={p._id} className="mini-post-item">
                  <span className={`mood-badge mood-${p.mood || 'Chill'}`}>{p.mood || 'Vibe'}</span>
                  <p>{p.text || 'Shared a photo'}</p>
                </div>
              ))}
            </div>
            <button
              className="btn-primary full-width"
              onClick={() => {
                setActiveAuthor(profileUser);
                setTab('all');
                setProfileUser(null);
              }}
            >
              Filter feed by @{profileUser}
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete this vibe?</h2>
              <button className="icon-circle-btn" onClick={() => setDeleteTarget(null)}>
                <IconX />
              </button>
            </div>
            <p className="muted-sub" style={{ marginBottom: 16 }}>
              This will permanently remove the post and its comments from MongoDB.
            </p>
            <div className="edit-actions">
              <button className="btn-soft" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button className="btn-danger" onClick={confirmDeletePost}>
                Delete post
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightbox && (
        <div className="modal-backdrop lightbox" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="Full preview" />
        </div>
      )}
    </div>
  );
}
