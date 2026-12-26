import React, { useEffect, useMemo, useRef, useState } from 'react';
import { compressImageFile, getAvatar, getPastelColor } from '../utils/avatars';
import { IconImage, IconLink, IconX } from './Icons';

const MOODS = ['Shipping', 'Design', 'Learning', 'Celebrating', 'Chill'];
const DRAFT_KEY = 'vibe_composer_draft';
const DEFAULT_MENTIONS = ['yasin_dev', 'ananya_ui', 'arjun_mern', 'priya_builds'];

export default function CreatePost({
  user,
  onCreate,
  onRequireAuth,
  textareaRef,
  knownUsers = DEFAULT_MENTIONS,
}) {
  const [text, setText] = useState(() => localStorage.getItem(DRAFT_KEY) || '');
  const [mood, setMood] = useState('Shipping');
  const [image, setImage] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [imgBroken, setImgBroken] = useState(false);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [mentionQuery, setMentionQuery] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const fileRef = useRef(null);

  useEffect(() => {
    if (text) localStorage.setItem(DRAFT_KEY, text);
    else localStorage.removeItem(DRAFT_KEY);
  }, [text]);

  useEffect(() => {
    setImgBroken(false);
  }, [image]);

  const avatarSrc = user ? getAvatar(user.username) : null;

  const mentionMatches = useMemo(() => {
    if (mentionQuery === null) return [];
    const q = mentionQuery.toLowerCase();
    return [...new Set([...DEFAULT_MENTIONS, ...knownUsers])]
      .filter((u) => u && u.toLowerCase().includes(q) && u !== user?.username)
      .slice(0, 5);
  }, [mentionQuery, knownUsers, user?.username]);

  function detectMention(value, cursorPos) {
    const before = value.slice(0, cursorPos ?? value.length);
    const m = before.match(/(?:^|\s)@([a-zA-Z0-9_]*)$/);
    if (m) {
      setMentionQuery(m[1]);
      setMentionIndex(0);
    } else {
      setMentionQuery(null);
    }
  }

  function insertMention(username) {
    const el = textareaRef?.current;
    const pos = el?.selectionStart ?? text.length;
    const before = text.slice(0, pos);
    const after = text.slice(pos);
    const replaced = before.replace(/@([a-zA-Z0-9_]*)$/, `@${username} `);
    setText(replaced + after);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(replaced.length, replaced.length);
      }
    });
  }

  async function processFile(file) {
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file);
      setImage(compressed);
      setShowUrl(false);
      setUrlInput('');
    } catch (err) {
      setError(err.message || 'Could not process that image.');
    }
  }

  function handlePaste(e) {
    const items = Array.from(e.clipboardData?.items || []);
    const imgItem = items.find((i) => i.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        processFile(file);
      }
    }
  }

  function applyUrl() {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError('Image URL must start with http:// or https://');
      return;
    }
    setError('');
    setImage(trimmed);
    setShowUrl(false);
  }

  async function publish() {
    if (submitting) return;
    if (!user) return onRequireAuth();
    const cleanedOpts = pollOpts.map((o) => o.trim()).filter(Boolean);
    const poll =
      showPoll && pollQ.trim() && cleanedOpts.length >= 2
        ? { question: pollQ.trim(), options: cleanedOpts.slice(0, 4) }
        : undefined;

    if (!text.trim() && !image.trim() && !poll) {
      setError('Add text, an image, or a poll to publish.');
      return;
    }
    if (image && imgBroken) {
      setError('That image URL failed to load. Fix or remove it before publishing.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreate({ text: text.trim(), image: image.trim(), mood, poll });
      setText('');
      setImage('');
      setUrlInput('');
      setShowUrl(false);
      setShowPoll(false);
      setPollQ('');
      setPollOpts(['', '']);
      setMentionQuery(null);
      localStorage.removeItem(DRAFT_KEY);
    } catch (err) {
      setError(err.message || 'Failed to publish post.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    publish();
  }

  const charPct = Math.min(1, text.length / 2000);
  const ringRadius = 9;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - charPct);

  return (
    <form
      className={`composer-card ${dragOver ? 'drag-over' : ''}`}
      onSubmit={handleSubmit}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) processFile(file);
      }}
    >
      {dragOver && (
        <div className="drop-overlay" aria-hidden="true">
          Drop image to attach
        </div>
      )}

      <div className="composer-top">
        {avatarSrc ? (
          <img className="avatar-md" src={avatarSrc} alt={user.username} />
        ) : (
          <div
            className="avatar-md avatar-fallback"
            style={{ background: user ? getPastelColor(user.username) : '#ede9fe' }}
          >
            {user ? user.username[0].toUpperCase() : 'V'}
          </div>
        )}
        <div className="composer-input-wrap">
          <textarea
            ref={textareaRef}
            rows={2}
            maxLength={2000}
            value={text}
            onPaste={handlePaste}
            onChange={(e) => {
              setText(e.target.value);
              detectMention(e.target.value, e.target.selectionStart);
            }}
            onClick={(e) => detectMention(e.target.value, e.target.selectionStart)}
            onKeyDown={(e) => {
              if (mentionMatches.length > 0) {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setMentionIndex((i) => (i + 1) % mentionMatches.length);
                  return;
                }
                if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setMentionIndex((i) => (i - 1 + mentionMatches.length) % mentionMatches.length);
                  return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                  e.preventDefault();
                  insertMention(mentionMatches[mentionIndex]);
                  return;
                }
                if (e.key === 'Escape') {
                  setMentionQuery(null);
                  return;
                }
              }
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                publish();
              }
            }}
            placeholder={
              user
                ? 'Share a vibe, @mention builders, add #tags, or paste a screenshot...'
                : 'Sign in to share your first vibe...'
            }
            aria-label="Create a new post"
          />

          {mentionMatches.length > 0 && (
            <div className="mention-dropdown" role="listbox" aria-label="Mention suggestions">
              {mentionMatches.map((uname, idx) => (
                <button
                  key={uname}
                  type="button"
                  role="option"
                  aria-selected={idx === mentionIndex}
                  className={`mention-option ${idx === mentionIndex ? 'active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    insertMention(uname);
                  }}
                >
                  {getAvatar(uname) ? (
                    <img className="avatar-xs" src={getAvatar(uname)} alt="" />
                  ) : (
                    <span
                      className="avatar-xs avatar-fallback"
                      style={{ background: getPastelColor(uname) }}
                    >
                      {uname[0].toUpperCase()}
                    </span>
                  )}
                  <span>@{uname}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {text.length >= 1800 && (
        <div className="char-counter-wrap">
          <svg width="24" height="24" viewBox="0 0 24 24" className="char-ring" aria-hidden="true">
            <circle cx="12" cy="12" r={ringRadius} stroke="var(--border)" strokeWidth="2.5" fill="none" />
            <circle
              cx="12"
              cy="12"
              r={ringRadius}
              stroke={text.length >= 1980 ? 'var(--danger-ink)' : 'var(--lavender-ink)'}
              strokeWidth="2.5"
              fill="none"
              strokeDasharray={ringCirc}
              strokeDashoffset={ringOffset}
              strokeLinecap="round"
              transform="rotate(-90 12 12)"
            />
          </svg>
          <span className={`char-counter ${text.length >= 1980 ? 'danger' : ''}`}>
            {text.length} / 2000
          </span>
        </div>
      )}

      {image && (
        <div className="composer-preview">
          {imgBroken ? (
            <div className="img-broken-box">Image URL could not be loaded. Please check the link.</div>
          ) : (
            <img src={image} alt="Upload preview" onError={() => setImgBroken(true)} />
          )}
          <button
            type="button"
            className="preview-remove"
            onClick={() => {
              setImage('');
              setImgBroken(false);
            }}
            aria-label="Remove image"
          >
            <IconX size={14} />
          </button>
        </div>
      )}

      {showUrl && (
        <div className="url-row">
          <input
            type="url"
            placeholder="https://example.com/photo.jpg"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyUrl();
              }
            }}
          />
          <button type="button" className="btn-soft" onClick={applyUrl}>
            Attach
          </button>
        </div>
      )}

      {showPoll && (
        <div className="poll-builder">
          <input
            type="text"
            maxLength={160}
            placeholder="Poll question..."
            value={pollQ}
            onChange={(e) => setPollQ(e.target.value)}
            className="poll-builder-input"
          />
          <div className="poll-builder-grid">
            {pollOpts.map((val, idx) => (
              <div key={idx} className="poll-opt-input-wrap">
                <input
                  type="text"
                  maxLength={80}
                  placeholder={`Option ${idx + 1}`}
                  value={val}
                  onChange={(e) =>
                    setPollOpts((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))
                  }
                  className="poll-builder-input"
                />
                {pollOpts.length > 2 && (
                  <button
                    type="button"
                    className="poll-opt-remove"
                    aria-label={`Remove option ${idx + 1}`}
                    onClick={() => setPollOpts((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <IconX size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
          {pollOpts.length < 4 && (
            <button
              type="button"
              className="btn-soft"
              style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: 11.5 }}
              onClick={() => setPollOpts((p) => [...p, ''])}
            >
              + Add option
            </button>
          )}
        </div>
      )}

      <div className="mood-row">
        {MOODS.map((m) => (
          <button
            key={m}
            type="button"
            className={`mood-chip mood-${m} ${mood === m ? 'active' : ''}`}
            onClick={() => setMood(m)}
          >
            {m}
          </button>
        ))}
      </div>

      {error && <div className="inline-error">{error}</div>}

      <div className="composer-footer">
        <div className="composer-tools">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            hidden
            onChange={(e) => processFile(e.target.files?.[0])}
          />
          <button type="button" className="tool-pill" onClick={() => fileRef.current?.click()}>
            <IconImage size={16} /> <span>Photo</span>
          </button>
          <button
            type="button"
            className={`tool-pill ${showUrl ? 'active' : ''}`}
            onClick={() => setShowUrl((s) => !s)}
          >
            <IconLink size={15} /> <span>URL</span>
          </button>
          <button
            type="button"
            className={`tool-pill ${showPoll ? 'active' : ''}`}
            onClick={() => setShowPoll((s) => !s)}
          >
            <span>Poll</span>
          </button>
        </div>

        <button
          type="submit"
          className="btn-primary btn-sm"
          disabled={submitting}
          title="Publish (Ctrl/Cmd + Enter)"
        >
          {submitting ? 'Posting...' : 'Publish'}
        </button>
      </div>
    </form>
  );
}
