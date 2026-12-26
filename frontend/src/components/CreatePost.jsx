import React, { useEffect, useRef, useState } from 'react';
import { compressImageFile, getAvatar, getPastelColor } from '../utils/avatars';
import { IconImage, IconLink, IconX } from './Icons';

const MOODS = ['Shipping', 'Design', 'Learning', 'Celebrating', 'Chill'];
const DRAFT_KEY = 'vibe_composer_draft';

export default function CreatePost({ user, onCreate, onRequireAuth, textareaRef }) {
  const [text, setText] = useState(() => localStorage.getItem(DRAFT_KEY) || '');
  const [mood, setMood] = useState('Shipping');
  const [image, setImage] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [showPoll, setShowPoll] = useState(false);
  const [pollQ, setPollQ] = useState('');
  const [pollOpts, setPollOpts] = useState(['', '']);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    if (text) localStorage.setItem(DRAFT_KEY, text);
    else localStorage.removeItem(DRAFT_KEY);
  }, [text]);

  const avatarSrc = user ? getAvatar(user.username) : null;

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
    const poll = showPoll && pollQ.trim() && cleanedOpts.length >= 2
      ? { question: pollQ.trim(), options: cleanedOpts.slice(0, 4) }
      : undefined;

    if (!text.trim() && !image.trim() && !poll) {
      setError('Add text, an image, or a poll to publish.');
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

  return (
    <form
      className={`composer-card ${dragOver ? 'drag-over' : ''}`}
      onSubmit={handleSubmit}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) processFile(file);
      }}
    >
      <div className="composer-top">
        {avatarSrc ? (
          <img className="avatar-md" src={avatarSrc} alt={user.username} />
        ) : (
          <div className="avatar-md avatar-fallback" style={{ background: user ? getPastelColor(user.username) : '#ede9fe' }}>
            {user ? user.username[0].toUpperCase() : 'V'}
          </div>
        )}
        <textarea
          ref={textareaRef}
          rows={2}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              publish();
            }
          }}
          placeholder={user ? 'Share a vibe, add #tags, or press Ctrl+Enter to post...' : 'Sign in to share your first vibe...'}
        />
      </div>

      {text.length >= 1800 && (
        <div style={{ textAlign: 'right', fontSize: 11.5, color: text.length >= 1980 ? '#c52233' : '#8b8ea0', marginTop: 4 }}>
          {text.length} / 2000
        </div>
      )}

      {image && (
        <div className="composer-preview">
          <img src={image} alt="Upload preview" />
          <button type="button" className="preview-remove" onClick={() => setImage('')} aria-label="Remove image">
            <IconX size={14} />
          </button>
        </div>
      )}

      {showUrl && (
        <div className="url-row">
          <input type="url" placeholder="https://example.com/photo.jpg" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} />
          <button type="button" className="btn-soft" onClick={applyUrl}>Attach</button>
        </div>
      )}

      {showPoll && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
          <input
            type="text"
            maxLength={160}
            placeholder="Poll question..."
            value={pollQ}
            onChange={(e) => setPollQ(e.target.value)}
            style={{ border: '1.5px solid var(--border)', background: 'var(--surface-soft)', color: 'var(--ink)', borderRadius: 12, padding: '8px 12px', fontSize: 13 }}
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {pollOpts.map((val, idx) => (
              <input
                key={idx}
                type="text"
                maxLength={80}
                placeholder={`Option ${idx + 1}`}
                value={val}
                onChange={(e) => setPollOpts((prev) => prev.map((x, i) => (i === idx ? e.target.value : x)))}
                style={{ border: '1.5px solid var(--border)', background: 'var(--surface-soft)', color: 'var(--ink)', borderRadius: 12, padding: '7px 11px', fontSize: 12.5 }}
              />
            ))}
          </div>
          {pollOpts.length < 4 && (
            <button type="button" className="btn-soft" style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: 11.5 }} onClick={() => setPollOpts((p) => [...p, ''])}>
              + Add option
            </button>
          )}
        </div>
      )}

      <div className="mood-row">
        {MOODS.map((m) => (
          <button key={m} type="button" className={`mood-chip mood-${m} ${mood === m ? 'active' : ''}`} onClick={() => setMood(m)}>
            {m}
          </button>
        ))}
      </div>

      {error && <div className="inline-error">{error}</div>}

      <div className="composer-footer">
        <div className="composer-tools">
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => processFile(e.target.files?.[0])} />
          <button type="button" className="tool-pill" onClick={() => fileRef.current?.click()}>
            <IconImage size={16} /> <span>Photo</span>
          </button>
          <button type="button" className="tool-pill" onClick={() => setShowUrl((s) => !s)}>
            <IconLink size={15} /> <span>URL</span>
          </button>
          <button type="button" className="tool-pill" onClick={() => setShowPoll((s) => !s)}>
            <span>Poll</span>
          </button>
        </div>

        <button type="submit" className="btn-primary btn-sm" disabled={submitting}>
          {submitting ? 'Posting...' : 'Publish'}
        </button>
      </div>
    </form>
  );
}
