import React, { useState } from 'react';
import { getAvatar, getPastelColor } from '../utils/avatars';
import {
  IconBookmark,
  IconComment,
  IconEdit,
  IconHeart,
  IconShare,
  IconTrash,
  IconX,
} from './Icons';

const MOODS = ['Shipping', 'Design', 'Learning', 'Celebrating', 'Chill'];

function formatRelative(dateStr) {
  const d = new Date(dateStr);
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60) return 'Just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 172800) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function Avatar({ username, size = 'md', onClick }) {
  const src = getAvatar(username);
  const cls = `avatar-${size}`;
  if (src) {
    return (
      <img
        className={`${cls} ${onClick ? 'clickable' : ''}`}
        src={src}
        alt={username}
        onClick={onClick}
      />
    );
  }
  return (
    <div
      className={`${cls} avatar-fallback ${onClick ? 'clickable' : ''}`}
      style={{ background: getPastelColor(username) }}
      onClick={onClick}
    >
      {(username || '?')[0].toUpperCase()}
    </div>
  );
}

export default function PostCard({
  post,
  currentUser,
  saved,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeleteComment,
  onEditPost,
  onTogglePin,
  onDeletePost,
  onTagClick,
  onOpenLikes,
  onOpenProfile,
  onOpenImage,
  onShare,
}) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [heartPop, setHeartPop] = useState(false);
  const [pointsDelta, setPointsDelta] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(post.text || '');
  const [editMood, setEditMood] = useState(post.mood || 'Shipping');
  const [savingEdit, setSavingEdit] = useState(false);

  const isOwner = currentUser && currentUser.username === post.username;
  const liked = currentUser && (post.likes || []).includes(currentUser.username);
  const likes = post.likes || [];
  const comments = post.comments || [];
  const wordCount = (post.text || '').trim().split(/\s+/).filter(Boolean).length;
  const readMins = wordCount >= 40 ? Math.max(1, Math.round(wordCount / 180)) : 0;

  function handleLikeClick() {
    setHeartPop(false);
    if (currentUser) {
      const nextDelta = liked ? '-5' : '+5';
      setPointsDelta(nextDelta);
      setTimeout(() => setPointsDelta(null), 780);
    }
    requestAnimationFrame(() => setHeartPop(true));
    onToggleLike(post._id);
  }

  async function handleCommentSubmit(e) {
    e.preventDefault();
    const val = commentText.trim();
    if (!val) return;
    const ok = await onAddComment(post._id, val);
    if (ok) {
      setCommentText('');
      setCommentsOpen(true);
    }
  }

  async function handleSaveEdit() {
    setSavingEdit(true);
    const ok = await onEditPost(post._id, { text: editText.trim(), mood: editMood });
    setSavingEdit(false);
    if (ok) setEditing(false);
  }

  function renderRichText(raw) {
    if (!raw) return null;
    const parts = raw.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, idx) =>
      part.startsWith('#') ? (
        <button
          key={idx}
          type="button"
          className="hashtag-btn"
          onClick={() => onTagClick(part.toLowerCase())}
        >
          {part}
        </button>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  }

  return (
    <article className={`post-card ${post.pinned ? 'is-pinned' : ''}`}>
      {post.pinned && (
        <div className="pinned-ribbon" aria-label="Pinned post">
          <span aria-hidden="true">📌</span> Pinned vibe
        </div>
      )}
      <div className="post-header">
        <div className="post-author" onClick={() => onOpenProfile(post.username)}>
          <Avatar username={post.username} size="md" />
          <div>
            <div className="author-name">@{post.username}</div>
            <div className="author-meta">
              {formatRelative(post.createdAt)}
              {readMins > 0 && <span className="read-time-pill">{readMins} min read</span>}
            </div>
          </div>
        </div>

        <div className="post-header-right">
          {post.mood && <span className={`mood-badge mood-${post.mood}`}>{post.mood}</span>}
          {isOwner && !editing && (
            <div className="owner-actions">
              {onTogglePin && (
                <button
                  type="button"
                  className={`icon-subtle-btn ${post.pinned ? 'pin-active' : ''}`}
                  title={post.pinned ? 'Unpin post' : 'Pin post to top'}
                  aria-label={post.pinned ? 'Unpin post' : 'Pin post to top'}
                  onClick={() => onTogglePin(post._id)}
                >
                  <span style={{ fontSize: 13 }} aria-hidden="true">📌</span>
                </button>
              )}
              <button
                type="button"
                className="icon-subtle-btn"
                title="Edit post"
                aria-label="Edit post"
                onClick={() => {
                  setEditText(post.text || '');
                  setEditMood(post.mood || 'Shipping');
                  setEditing(true);
                }}
              >
                <IconEdit />
              </button>
              <button
                type="button"
                className="icon-subtle-btn danger"
                title="Delete post"
                onClick={() => onDeletePost(post)}
              >
                <IconTrash />
              </button>
            </div>
          )}
        </div>
      </div>

      {editing ? (
        <div className="edit-box">
          <textarea
            rows={3}
            value={editText}
            maxLength={2000}
            onChange={(e) => setEditText(e.target.value)}
          />
          <div className="mood-row">
            {MOODS.map((m) => (
              <button
                key={m}
                type="button"
                className={`mood-chip mood-${m} ${editMood === m ? 'active' : ''}`}
                onClick={() => setEditMood(m)}
              >
                {m}
              </button>
            ))}
          </div>
          <div className="edit-actions">
            <button type="button" className="btn-soft" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="button" className="btn-primary btn-sm" onClick={handleSaveEdit} disabled={savingEdit}>
              {savingEdit ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </div>
      ) : (
        post.text && <p className="post-text">{renderRichText(post.text)}</p>
      )}

      {post.image && (
        <button type="button" className="post-image-btn" onClick={() => onOpenImage(post.image)}>
          <img src={post.image} alt="Post attachment" loading="lazy" />
        </button>
      )}

      {likes.length > 0 && (
        <button type="button" className="liked-by-pill" onClick={() => onOpenLikes(likes)}>
          <div className="avatar-stack">
            {likes.slice(0, 3).map((u) => (
              <Avatar key={u} username={u} size="xs" />
            ))}
          </div>
          <span>
            Liked by <strong>@{likes[0]}</strong>
            {likes.length > 1 ? ` and ${likes.length - 1} other${likes.length > 2 ? 's' : ''}` : ''}
          </span>
        </button>
      )}

      <div className="action-bar">
        <div className="action-group">
          <button
            type="button"
            className={`action-btn like-btn-wrap ${liked ? 'liked' : ''} ${heartPop ? 'pop' : ''}`}
            onClick={handleLikeClick}
            onAnimationEnd={() => setHeartPop(false)}
          >
            <IconHeart size={17} filled={liked} />
            <span>{likes.length}</span>
            {pointsDelta && (
              <span
                className={`points-float ${pointsDelta === '+5' ? 'plus' : 'minus'}`}
                aria-hidden="true"
              >
                {pointsDelta}
              </span>
            )}
          </button>
          <button
            type="button"
            className="action-btn"
            onClick={() => setCommentsOpen((o) => !o)}
          >
            <IconComment size={17} />
            <span>{comments.length}</span>
          </button>
          <button type="button" className="action-btn" onClick={() => onShare(post)}>
            <IconShare size={16} />
          </button>
        </div>

        <button
          type="button"
          className={`action-btn ${saved ? 'saved' : ''}`}
          onClick={() => onToggleSave(post._id)}
          aria-label={saved ? 'Remove bookmark' : 'Bookmark post'}
        >
          <IconBookmark size={16} filled={saved} />
          <span>{saved ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {commentsOpen && (
        <div className="comments-drawer">
          {comments.length === 0 ? (
            <p className="comments-empty">No comments yet. Start the conversation!</p>
          ) : (
            comments.map((c, idx) => (
              <div key={c._id || idx} className="comment-row">
                <Avatar
                  username={c.username}
                  size="sm"
                  onClick={() => onOpenProfile(c.username)}
                />
                <div className="comment-bubble">
                  <div className="comment-head">
                    <button
                      type="button"
                      className="comment-author"
                      onClick={() => onOpenProfile(c.username)}
                    >
                      @{c.username}
                    </button>
                    {currentUser && currentUser.username === c.username && c._id && (
                      <button
                        type="button"
                        className="comment-delete"
                        onClick={() => onDeleteComment(post._id, c._id)}
                        title="Delete comment"
                      >
                        <IconX size={12} />
                      </button>
                    )}
                  </div>
                  <span>{c.text}</span>
                </div>
              </div>
            ))
          )}

          <form className="comment-form" onSubmit={handleCommentSubmit}>
            <input
              type="text"
              placeholder={currentUser ? 'Write a comment...' : 'Sign in to comment...'}
              value={commentText}
              maxLength={500}
              onChange={(e) => setCommentText(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-xs">
              Send
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
