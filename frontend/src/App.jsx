import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api/client';
import { getAvatar, getPastelColor } from './utils/avatars';
import AuthModal from './components/AuthModal';
import CreatePost from './components/CreatePost';
import PostCard from './components/PostCard';
import {
  IconBell,
  IconBookmark,
  IconHome,
  IconLogOut,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
  IconUser,
  IconUsers,
  IconX,
} from './components/Icons';

const BUILDERS = ['yasin_dev', 'ananya_ui', 'arjun_mern', 'priya_builds'];
const BANNER_SWATCHES = ['#f1ecff', '#fff4d6', '#e6f9f0', '#e7f4ff', '#ffeaf3'];
const SEEN_ACTIVITY_KEY = 'vibe_seen_activity_count';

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
  const [tab, setTab] = useState('all'); // all | following | saved | mine
  const [sort, setSort] = useState('latest'); // latest | liked | discussed
  const [apiStatus, setApiStatus] = useState('checking'); // checking | ok | waking
  const [leaderboard, setLeaderboard] = useState([]);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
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
  const [likesQuery, setLikesQuery] = useState('');
  const [profileUser, setProfileUser] = useState(null); // username | null
  const [profileData, setProfileData] = useState(null); // server user doc | null
  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [bannerDraft, setBannerDraft] = useState('#f1ecff');
  const [savingProfile, setSavingProfile] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [seenActivityCount, setSeenActivityCount] = useState(() => {
    try {
      return parseInt(localStorage.getItem(SEEN_ACTIVITY_KEY) || '0', 10) || 0;
    } catch {
      return 0;
    }
  });
  const [deleteTarget, setDeleteTarget] = useState(null); // post | null
  const [lightbox, setLightbox] = useState(null); // image src | null
  const [highlightedPostId, setHighlightedPostId] = useState(null);
  const [toast, setToast] = useState('');

  const composerRef = useRef(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2400);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('vibe_theme', theme);
  }, [theme]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 150);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setTab((prev) => (prev === 'mine' || prev === 'following' ? 'all' : prev));
      showToast('Session expired — please sign in again.');
      setAuthMode('login');
      setAuthOpen(true);
    };
    window.addEventListener('vibe:auth-expired', onExpired);
    return () => window.removeEventListener('vibe:auth-expired', onExpired);
  }, [showToast]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setLikesModal(null);
        setProfileUser(null);
        setActivityOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadPosts = useCallback(
    async (page = 1, append = false, sortMode = sort) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      const wakeTimer = setTimeout(() => setApiStatus((s) => (s === 'ok' ? s : 'waking')), 2500);
      try {
        const data = await api.getPosts(page, 6, { sort: sortMode });
        setPosts((prev) => (append ? [...prev, ...(data.posts || [])] : data.posts || []));
        setPagination(data.pagination || { page, total: 0, hasMore: false });
        setApiStatus('ok');
      } catch (err) {
        setApiStatus('waking');
        showToast(err.message || 'Could not load feed.');
      } finally {
        clearTimeout(wakeTimer);
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [showToast, sort]
  );

  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await api.getLeaderboard();
      setLeaderboard(data.leaders || data.users || []);
    } catch {
      // silent fallback to BUILDERS
    }
  }, []);

  useEffect(() => {
    loadPosts(1, false, sort);
  }, [loadPosts, sort]);

  useEffect(() => {
    loadLeaderboard();
    api.health().then(() => setApiStatus('ok')).catch(() => setApiStatus('waking'));
    const onScroll = () => setShowTopBtn(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [loadLeaderboard]);

  // Keep signed-in user profile fresh from MongoDB users collection after reload
  useEffect(() => {
    const token = localStorage.getItem('vibe_token');
    if (!token || !user?.username) return;
    let cancelled = false;
    api
      .getProfile(user.username)
      .then((data) => {
        if (cancelled || !data?.user) return;
        setUser((prev) => {
          if (!prev || prev.username !== data.user.username) return prev;
          const next = {
            ...prev,
            points: data.user.points,
            bio: data.user.bio || '',
            bannerColor: data.user.bannerColor || '#f1ecff',
            following: data.user.following || [],
          };
          localStorage.setItem('vibe_user', JSON.stringify(next));
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle /post/:id permalink on initial load
  useEffect(() => {
    const match = window.location.pathname.match(/^\/post\/([a-f0-9]{24})$/i);
    if (!match) return;
    const pid = match[1];
    setHighlightedPostId(pid);
    api
      .getPost(pid)
      .then((data) => {
        if (data?.post) {
          setPosts((prev) =>
            prev.some((p) => p._id === data.post._id) ? prev : [data.post, ...prev]
          );
          setTimeout(() => {
            document.getElementById(`post-${pid}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 250);
        }
      })
      .catch(() => showToast('That post link could not be found.'));
  }, [showToast]);

  // Fetch live profile metadata from MongoDB users collection whenever profile modal opens
  useEffect(() => {
    if (!profileUser) {
      setProfileData(null);
      setEditingBio(false);
      return;
    }
    if (user && profileUser === user.username) {
      setBioDraft(user.bio || '');
      setBannerDraft(user.bannerColor || '#f1ecff');
    } else {
      setBioDraft('');
      setBannerDraft('#f1ecff');
    }
    let cancelled = false;
    api
      .getProfile(profileUser)
      .then((data) => {
        if (cancelled) return;
        setProfileData(data.user || null);
        setBioDraft(data.user?.bio || '');
        setBannerDraft(data.user?.bannerColor || '#f1ecff');
      })
      .catch(() => {
        if (!cancelled) setProfileData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [profileUser, user?.username, user?.bio, user?.bannerColor]);

  function updateUser(patch) {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...patch };
      localStorage.setItem('vibe_user', JSON.stringify(updated));
      return updated;
    });
  }

  function updateUserPoints(newPoints) {
    if (typeof newPoints !== 'number') return;
    updateUser({ points: newPoints });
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
    setActivityOpen(false);
    if (tab === 'mine' || tab === 'following') setTab('all');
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
    loadLeaderboard();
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
      loadLeaderboard();
      setDeleteTarget(null);
      showToast('Post deleted (−100 pts)');
    } catch (err) {
      showToast(err.message || 'Delete failed.');
    }
  }

  async function handleTogglePin(id) {
    try {
      const data = await api.togglePin(id);
      setPosts((prev) => {
        const updated = prev.map((p) => (p._id === id ? data.post : p));
        return [...updated].sort((a, b) => {
          if (!!a.pinned !== !!b.pinned) return b.pinned ? 1 : -1;
          return new Date(b.createdAt) - new Date(a.createdAt);
        });
      });
      showToast(data.post?.pinned ? 'Pinned to top!' : 'Post unpinned');
    } catch (err) {
      showToast(err.message || 'Could not toggle pin.');
    }
  }

  async function handleVotePoll(postId, optionIndex) {
    if (!user) {
      requireAuth();
      return;
    }
    try {
      const data = await api.votePoll(postId, optionIndex);
      setPosts((prev) => prev.map((p) => (p._id === postId ? data.post : p)));
      showToast('Vote recorded!');
    } catch (err) {
      showToast(err.message || 'Could not record vote.');
    }
  }

  async function handleToggleLike(id) {
    if (!user) return requireAuth();
    const uname = user.username;
    const prevPosts = posts;
    const prevPoints = user.points ?? 50;
    const target = posts.find((p) => p._id === id);
    const wasLiked = target && (target.likes || []).includes(uname);

    // Optimistic heart flip + points sync
    setPosts((curr) =>
      curr.map((p) => {
        if (p._id !== id) return p;
        const nextLikes = wasLiked
          ? (p.likes || []).filter((u) => u !== uname)
          : [...new Set([...(p.likes || []), uname])];
        return { ...p, likes: nextLikes };
      })
    );
    updateUserPoints(Math.max(0, prevPoints + (wasLiked ? -5 : 5)));

    try {
      const data = await api.toggleLike(id);
      setPosts((curr) => curr.map((p) => (p._id === id ? data.post : p)));
      updateUserPoints(data.points);
      loadLeaderboard();
      showToast(data.deltaPoints > 0 ? 'Liked! (+5 pts)' : 'Like removed (−5 pts)');
    } catch (err) {
      setPosts(prevPosts);
      updateUserPoints(prevPoints);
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
      loadLeaderboard();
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

  async function handleToggleFollow(targetUsername) {
    if (!user) return requireAuth();
    setFollowBusy(true);
    try {
      const data = await api.toggleFollow(targetUsername);
      updateUser({ following: data.following || [] });
      showToast(data.isFollowing ? `Following @${targetUsername}` : `Unfollowed @${targetUsername}`);
    } catch (err) {
      showToast(err.message || 'Could not update follow.');
    } finally {
      setFollowBusy(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await api.updateProfile({ bio: bioDraft.trim(), bannerColor: bannerDraft });
      if (data.user) {
        setProfileData(data.user);
        updateUser({ bio: data.user.bio, bannerColor: data.user.bannerColor });
      }
      setEditingBio(false);
      showToast('Profile updated');
    } catch (err) {
      showToast(err.message || 'Could not save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  function handleShare(post) {
    const permalink = `${window.location.origin}/post/${post._id}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(permalink).catch(() => {});
    }
    showToast('Copied post permalink!');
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

  const knownUsers = useMemo(() => {
    const set = new Set(BUILDERS);
    leaderboard.forEach((u) => u?.username && set.add(u.username));
    posts.forEach((p) => p?.username && set.add(p.username));
    return [...set];
  }, [leaderboard, posts]);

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

  const followingList = useMemo(() => user?.following || [], [user?.following]);

  // Activity feed derived purely from posts collection (strictly zero 3rd collection!)
  const activityItems = useMemo(() => {
    if (!user) return [];
    const items = [];
    posts.forEach((p) => {
      if (p.username !== user.username) return;
      (p.likes || []).forEach((liker) => {
        if (liker !== user.username) {
          items.push({
            id: `like-${p._id}-${liker}`,
            type: 'like',
            actor: liker,
            postId: p._id,
            snippet: (p.text || 'your vibe').slice(0, 48),
            time: p.createdAt,
          });
        }
      });
      (p.comments || []).forEach((c) => {
        if (c.username !== user.username) {
          items.push({
            id: `comment-${c._id || `${p._id}-${c.username}-${c.createdAt}`}`,
            type: 'comment',
            actor: c.username,
            postId: p._id,
            snippet: (c.text || '').slice(0, 56),
            time: c.createdAt || p.createdAt,
          });
        }
      });
    });
    return items.sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 20);
  }, [posts, user]);

  const unreadActivity = Math.max(0, activityItems.length - seenActivityCount);

  function openActivity() {
    if (!user) return requireAuth();
    setActivityOpen(true);
    setSeenActivityCount(activityItems.length);
    localStorage.setItem(SEEN_ACTIVITY_KEY, String(activityItems.length));
  }

  const filteredPosts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return posts.filter((p) => {
      if (tab === 'saved' && !savedIds.includes(p._id)) return false;
      if (tab === 'mine' && (!user || p.username !== user.username)) return false;
      if (tab === 'following' && (!user || !followingList.includes(p.username))) return false;
      if (activeAuthor && p.username !== activeAuthor) return false;
      if (q) {
        const hay = `${p.username} ${p.text || ''} ${p.mood || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [posts, tab, savedIds, user, followingList, activeAuthor, debouncedSearch]);

  const filteredLikes = useMemo(() => {
    if (!likesModal) return [];
    const q = likesQuery.trim().toLowerCase();
    return q ? likesModal.filter((u) => u.toLowerCase().includes(q)) : likesModal;
  }, [likesModal, likesQuery]);

  const profileStats = useMemo(() => {
    if (!profileUser) return null;
    const authored = posts.filter((p) => p.username === profileUser);
    const likesReceived = authored.reduce((sum, p) => sum + (p.likes?.length || 0), 0);
    return { authored, likesReceived };
  }, [profileUser, posts]);

  const isOwnProfile = !!(user && profileUser === user.username);
  const isFollowingProfile = !!(user && profileUser && followingList.includes(profileUser));

  return (
    <div className="layout-shell">
      {toast && <div className="toast" role="status">{toast}</div>}

      {/* Left Desktop Navigation Rail */}
      <aside className="left-rail">
        <div className="brand">
          <span className="brand-dot" />
          <span>vibe.</span>
          <span
            className={`api-health-dot ${apiStatus}`}
            title={apiStatus === 'ok' ? 'API Live (Render)' : 'Waking server...'}
            aria-label={apiStatus === 'ok' ? 'API connected' : 'Connecting to API'}
          />
        </div>

        <nav className="rail-nav" aria-label="Primary navigation">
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
          <button
            className={`rail-link ${tab === 'following' ? 'active' : ''}`}
            onClick={() => (user ? setTab('following') : requireAuth())}
          >
            <IconUsers /> <span>Following{user ? ` (${followingList.length})` : ''}</span>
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
          <button className="rail-link" onClick={openActivity}>
            <span className="bell-wrap">
              <IconBell />
              {user && unreadActivity > 0 && <span className="unread-dot" aria-hidden="true" />}
            </span>
            <span>Activity{user && unreadActivity > 0 ? ` (${unreadActivity})` : ''}</span>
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
              <button className="icon-subtle-btn" title="Sign out" aria-label="Sign out" onClick={handleLogout}>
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
            {user && (
              <button
                type="button"
                className="icon-circle-btn bell-wrap"
                aria-label="Open activity"
                onClick={openActivity}
              >
                <IconBell size={16} />
                {unreadActivity > 0 && <span className="unread-dot" aria-hidden="true" />}
              </button>
            )}
            <button
              className="icon-circle-btn"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label="Toggle theme"
            >
              {theme === 'light' ? <IconMoon size={16} /> : <IconSun size={16} />}
            </button>
            {user ? (
              <>
                <button className="profile-pill" onClick={() => setProfileUser(user.username)} aria-label="Open profile">
                  {getAvatar(user.username) && (
                    <img src={getAvatar(user.username)} alt={user.username} />
                  )}
                  <span className="pts-chip">{user.points ?? 50} pts</span>
                </button>
                <button
                  type="button"
                  className="icon-circle-btn"
                  title="Sign out"
                  aria-label="Sign out"
                  onClick={handleLogout}
                >
                  <IconLogOut size={16} />
                </button>
              </>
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
              <div className={`story-ring ${activeAuthor === name ? 'ring-active' : ''}`}>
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
              <img className="hero-mascot" src="/assets/hero-clouds.png" alt="Friendly cloud mascots" />
            </div>
            <div className="hero-body">
              <h1>Share the vibe</h1>
              <p>A calm, playful social feed for builders — post updates, run polls, tag moods, and cheer your crew.</p>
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

        {/* Render cold-start wake-up banner */}
        {apiStatus === 'waking' && loading && (
          <div className="wakeup-banner" role="status">
            <span className="wakeup-spinner" aria-hidden="true" />
            <span>Waking server on Render free tier — takes ~20s on first load...</span>
          </div>
        )}

        {/* Composer */}
        <CreatePost
          user={user}
          knownUsers={knownUsers}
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
              aria-label="Search feed"
            />
            {(search || activeAuthor) && (
              <button
                className="icon-subtle-btn"
                aria-label="Clear search and author filter"
                onClick={() => {
                  setSearch('');
                  setActiveAuthor('');
                }}
              >
                <IconX size={14} />
              </button>
            )}
          </div>
          <div className="controls-bottom-row">
            <div className="seg-tabs">
              <button className={`seg-tab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>
                All vibes
              </button>
              <button
                className={`seg-tab ${tab === 'following' ? 'active' : ''}`}
                onClick={() => (user ? setTab('following') : requireAuth())}
              >
                Following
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
            <div className="sort-row" role="group" aria-label="Sort posts">
              {[
                ['latest', 'Latest'],
                ['liked', 'Most liked'],
                ['discussed', 'Discussed'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`sort-pill ${sort === key ? 'active' : ''}`}
                  onClick={() => setSort(key)}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className={`icon-subtle-btn refresh-btn ${refreshing ? 'spinning' : ''}`}
                title="Refresh feed"
                aria-label="Refresh feed"
                onClick={() => {
                  setRefreshing(true);
                  loadPosts(1, false, sort);
                  loadLeaderboard();
                }}
              >
                ↻
              </button>
            </div>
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
            <h3>{tab === 'following' && followingList.length === 0 ? 'Follow a few builders' : 'No vibes match yet'}</h3>
            <p className="muted-sub">
              {tab === 'following' && followingList.length === 0
                ? 'Tap a builder below to follow their updates in this feed.'
                : 'Try clearing your filters or publish a fresh update.'}
            </p>
            {tab === 'following' && followingList.length === 0 ? (
              <div className="follow-suggestions">
                {BUILDERS.filter((b) => b !== user?.username).map((b) => (
                  <button
                    key={b}
                    type="button"
                    className="btn-soft"
                    onClick={() => handleToggleFollow(b)}
                    disabled={followBusy}
                  >
                    + Follow @{b}
                  </button>
                ))}
              </div>
            ) : (
              (search || activeAuthor || tab !== 'all') && (
                <button
                  type="button"
                  className="btn-soft"
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    setSearch('');
                    setActiveAuthor('');
                    setTab('all');
                  }}
                >
                  Clear all filters
                </button>
              )
            )}
          </div>
        ) : (
          filteredPosts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              currentUser={user}
              saved={savedIds.includes(post._id)}
              highlighted={highlightedPostId === post._id}
              onToggleLike={handleToggleLike}
              onToggleSave={handleToggleSave}
              onAddComment={handleAddComment}
              onDeleteComment={handleDeleteComment}
              onEditPost={handleEditPost}
              onTogglePin={handleTogglePin}
              onVotePoll={handleVotePoll}
              onDeletePost={setDeleteTarget}
              onTagClick={(tag) => setSearch(tag)}
              onOpenLikes={(list) => {
                setLikesQuery('');
                setLikesModal(list);
              }}
              onOpenProfile={setProfileUser}
              onOpenImage={setLightbox}
              onShare={handleShare}
            />
          ))
        )}

        {/* Load more pagination */}
        {!loading && pagination.hasMore && tab === 'all' && !debouncedSearch && !activeAuthor && (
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
          <h3>Top builders</h3>
          <div className="builder-list">
            {(leaderboard.length > 0
              ? leaderboard.slice(0, 5)
              : BUILDERS.map((u) => ({ username: u, points: null }))
            ).map((entry, idx) => {
              const name = entry.username;
              const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
              return (
                <button key={name} className="builder-row leaderboard-row" onClick={() => setProfileUser(name)}>
                  <span className="leader-rank" aria-hidden="true">{medal}</span>
                  {getAvatar(name) ? (
                    <img className="avatar-sm" src={getAvatar(name)} alt={name} />
                  ) : (
                    <span
                      className="avatar-sm avatar-fallback"
                      style={{ background: getPastelColor(name) }}
                    >
                      {name[0].toUpperCase()}
                    </span>
                  )}
                  <span className="leader-name">@{name}</span>
                  {typeof entry.points === 'number' && (
                    <span className="leader-pts">{entry.points} pts</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="side-proof-badge">
          2 MongoDB collections · Pure plain CSS
        </div>
      </aside>

      {/* Scroll-to-top floating pill */}
      {showTopBtn && (
        <button
          type="button"
          className="scroll-top-pill"
          aria-label="Scroll back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <span aria-hidden="true">↑</span>
          <span className="scroll-top-label"> Top</span>
        </button>
      )}

      {/* Mobile Floating Pill Bottom Dock */}
      <nav className="bottom-dock" aria-label="Mobile navigation">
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
        <div className="modal-backdrop" onClick={() => setLikesModal(null)} role="dialog" aria-modal="true">
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Liked by ({likesModal.length})</h2>
              <button className="icon-circle-btn" aria-label="Close likes modal" onClick={() => setLikesModal(null)}>
                <IconX />
              </button>
            </div>
            {likesModal.length > 3 && (
              <input
                type="text"
                className="modal-search-input"
                placeholder="Filter usernames..."
                value={likesQuery}
                onChange={(e) => setLikesQuery(e.target.value)}
                aria-label="Filter liked usernames"
              />
            )}
            <div className="likes-list">
              {filteredLikes.length === 0 ? (
                <p className="muted-sub">No matching usernames.</p>
              ) : (
                filteredLikes.map((uname) => (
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
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Activity Drawer / Modal (Derived purely from posts collection) */}
      {activityOpen && (
        <div className="modal-backdrop" onClick={() => setActivityOpen(false)} role="dialog" aria-modal="true">
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2>Activity</h2>
                <p className="muted-sub">Likes & comments on your vibes</p>
              </div>
              <button className="icon-circle-btn" aria-label="Close activity" onClick={() => setActivityOpen(false)}>
                <IconX />
              </button>
            </div>
            <div className="likes-list">
              {activityItems.length === 0 ? (
                <p className="muted-sub">No activity yet — post a vibe to get hearts and replies!</p>
              ) : (
                activityItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="activity-row"
                    onClick={() => {
                      setActivityOpen(false);
                      setTab('all');
                      setHighlightedPostId(item.postId);
                      setTimeout(() => {
                        document.getElementById(`post-${item.postId}`)?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }, 120);
                    }}
                  >
                    {getAvatar(item.actor) ? (
                      <img className="avatar-sm" src={getAvatar(item.actor)} alt={item.actor} />
                    ) : (
                      <span
                        className="avatar-sm avatar-fallback"
                        style={{ background: getPastelColor(item.actor) }}
                      >
                        {item.actor[0].toUpperCase()}
                      </span>
                    )}
                    <div className="activity-text">
                      <strong>@{item.actor}</strong>{' '}
                      <span>{item.type === 'like' ? 'liked your vibe' : 'commented'}:</span>
                      <div className="activity-snippet">"{item.snippet}"</div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Profile Drawer/Modal (MongoDB users collection: bio, bannerColor, following) */}
      {profileUser && profileStats && (
        <div className="modal-backdrop" onClick={() => setProfileUser(null)} role="dialog" aria-modal="true">
          <div className="modal-card modal-sm profile-modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              className="profile-banner"
              style={{
                background: editingBio
                  ? bannerDraft
                  : profileData?.bannerColor || (isOwnProfile ? user?.bannerColor : '') || '#f1ecff',
              }}
            >
              <button
                className="icon-circle-btn profile-close-btn"
                aria-label="Close profile"
                onClick={() => setProfileUser(null)}
              >
                <IconX />
              </button>
            </div>

            <div className="profile-modal-body">
              <div className="profile-modal-head">
                {getAvatar(profileUser) ? (
                  <img className="avatar-lg profile-avatar-overlap" src={getAvatar(profileUser)} alt={profileUser} />
                ) : (
                  <div
                    className="avatar-lg avatar-fallback profile-avatar-overlap"
                    style={{ background: getPastelColor(profileUser) }}
                  >
                    {profileUser[0].toUpperCase()}
                  </div>
                )}
                <div className="profile-title-block">
                  <h2>@{profileUser}</h2>
                  {!editingBio && (
                    <p className="muted-sub">
                      {profileData?.bio || (isOwnProfile ? user?.bio : '') || 'Builder on vibe.'}
                    </p>
                  )}
                </div>
              </div>

              {editingBio && isOwnProfile ? (
                <form className="bio-editor" onSubmit={handleSaveProfile}>
                  <textarea
                    rows={2}
                    maxLength={160}
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    placeholder="Write a short bio..."
                    aria-label="Edit bio"
                  />
                  <div className="bio-counter">{bioDraft.length} / 160</div>
                  <div className="swatch-row" role="group" aria-label="Choose profile banner color">
                    {BANNER_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        className={`banner-swatch ${bannerDraft === hex ? 'active' : ''}`}
                        style={{ background: hex }}
                        aria-label={`Banner color ${hex}`}
                        onClick={() => setBannerDraft(hex)}
                      />
                    ))}
                  </div>
                  <div className="edit-actions">
                    <button type="button" className="btn-soft" onClick={() => setEditingBio(false)}>
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary btn-sm" disabled={savingProfile}>
                      {savingProfile ? 'Saving...' : 'Save profile'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="profile-action-row">
                  {isOwnProfile ? (
                    <button type="button" className="btn-soft" onClick={() => setEditingBio(true)}>
                      Edit bio & banner
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={isFollowingProfile ? 'btn-soft' : 'btn-primary btn-sm'}
                      disabled={followBusy}
                      onClick={() => handleToggleFollow(profileUser)}
                    >
                      {isFollowingProfile ? 'Following' : 'Follow'}
                    </button>
                  )}
                </div>
              )}

              <div className="stats-grid" style={{ marginTop: 12 }}>
                <div className="stat-tile lavender">
                  <span className="stat-label">Posts</span>
                  <strong>{profileStats.authored.length}</strong>
                </div>
                <div className="stat-tile pink">
                  <span className="stat-label">Likes</span>
                  <strong>{profileStats.likesReceived}</strong>
                </div>
                <div className="stat-tile amber">
                  <span className="stat-label">Points</span>
                  <strong>{isOwnProfile ? user.points ?? 50 : profileData?.points ?? '—'}</strong>
                </div>
              </div>

              <div className="profile-posts-list">
                {profileStats.authored.map((p) => (
                  <div key={p._id} className="mini-post-item">
                    <span className={`mood-badge mood-${p.mood || 'Chill'}`}>{p.mood || 'Vibe'}</span>
                    <p>{p.text || (p.poll?.question ? `Poll: ${p.poll.question}` : 'Shared a photo')}</p>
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

              {isOwnProfile && (
                <button
                  type="button"
                  className="btn-soft full-width"
                  style={{ marginTop: 8, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                  onClick={() => {
                    setProfileUser(null);
                    handleLogout();
                  }}
                >
                  <IconLogOut size={15} /> Sign out
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="modal-backdrop" onClick={() => setDeleteTarget(null)} role="dialog" aria-modal="true">
          <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Delete this vibe?</h2>
              <button className="icon-circle-btn" aria-label="Cancel delete" onClick={() => setDeleteTarget(null)}>
                <IconX />
              </button>
            </div>
            <p className="muted-sub" style={{ marginBottom: 16 }}>
              This will permanently remove the post and its comments from MongoDB (−100 pts).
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
