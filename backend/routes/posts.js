const express = require('express');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

const VALID_IMAGE_PATTERN = /^(\/assets\/[a-zA-Z0-9._-]+|https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i;

function extractTags(text) {
  const matches = (text || '').match(/#[a-zA-Z0-9_]+/g) || [];
  return [...new Set(matches.map((t) => t.toLowerCase()))].slice(0, 8);
}

function validateImage(image) {
  if (!image) return null;
  if (!VALID_IMAGE_PATTERN.test(image)) {
    return { status: 400, message: 'Image must be a valid http(s) URL, local asset, or PNG/JPEG/WebP/GIF data URL.' };
  }
  if (image.length > 2_200_000) {
    return { status: 413, message: 'Image is too large. Please upload a smaller or compressed image (~1.5 MB max).' };
  }
  return null;
}

// GET /api/posts?page=1&limit=10&sort=latest|liked|discussed&author=&tag=&authors=a,b
router.get('/', async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(25, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;
    const sortMode = String(req.query.sort || 'latest').toLowerCase();

    const filter = {};
    if (req.query.author) filter.username = String(req.query.author).trim();
    if (req.query.authors) {
      const list = String(req.query.authors).split(',').map((s) => s.trim()).filter(Boolean);
      if (list.length) filter.username = { $in: list };
    }
    if (req.query.tag) {
      const t = String(req.query.tag).trim().toLowerCase();
      filter.tags = t.startsWith('#') ? t : `#${t}`;
    }

    let posts;
    const total = await Post.countDocuments(filter);

    if (sortMode === 'liked' || sortMode === 'discussed') {
      const metric = sortMode === 'liked' ? { $size: '$likes' } : { $size: '$comments' };
      posts = await Post.aggregate([
        { $match: filter },
        { $addFields: { _metric: metric } },
        { $sort: { pinned: -1, _metric: -1, createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        { $project: { _metric: 0 } },
      ]);
    } else {
      posts = await Post.find(filter)
        .sort({ pinned: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
    }

    return res.json({
      posts,
      pagination: { page, limit, total, hasMore: skip + posts.length < total },
    });
  } catch (err) {
    console.error('Fetch posts error:', err.message);
    return res.status(500).json({ message: 'Failed to load feed.' });
  }
});

// GET /api/posts/:id (Single post permalink)
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const post = await Post.findById(req.params.id).lean();
    if (!post) return res.status(404).json({ message: 'Post not found.' });
    return res.json({ post });
  } catch (err) {
    console.error('Single post error:', err.message);
    return res.status(500).json({ message: 'Failed to load post.' });
  }
});

// POST /api/posts (Text, image, poll, or combination)
router.post('/', auth, async (req, res) => {
  try {
    const text = (req.body.text || '').trim();
    const image = (req.body.image || '').trim();
    const mood = (req.body.mood || '').trim().slice(0, 40);

    let poll = undefined;
    if (req.body.poll && req.body.poll.question && Array.isArray(req.body.poll.options)) {
      const options = req.body.poll.options
        .map((o) => String(typeof o === 'string' ? o : o?.text || '').trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 4)
        .map((optText) => ({ text: optText, votes: [] }));
      if (options.length >= 2) {
        poll = { question: String(req.body.poll.question).trim().slice(0, 160), options };
      }
    }

    if (!text && !image && !poll) {
      return res.status(400).json({ message: 'Add text, an image, or a poll to create a post.' });
    }
    if (text.length > 2000) {
      return res.status(400).json({ message: 'Post text must be 2,000 characters or fewer.' });
    }
    const imgErr = validateImage(image);
    if (imgErr) return res.status(imgErr.status).json({ message: imgErr.message });

    const post = await Post.create({
      authorId: req.user.id,
      username: req.user.username,
      text,
      image,
      mood,
      poll,
      tags: extractTags(text),
      likes: [],
      comments: [],
    });

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $inc: { points: 100 } },
      { new: true }
    ).select('points');

    return res.status(201).json({ post, points: updatedUser?.points ?? 50 });
  } catch (err) {
    console.error('Create post error:', err.message);
    return res.status(500).json({ message: 'Failed to create post.' });
  }
});

// PATCH /api/posts/:id (Owner-only edit)
router.patch('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const existing = await Post.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Post not found.' });
    if (String(existing.authorId) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You can only edit your own posts.' });
    }

    const text = req.body.text !== undefined ? String(req.body.text).trim() : existing.text;
    const image = req.body.image !== undefined ? String(req.body.image).trim() : existing.image;
    const mood = req.body.mood !== undefined ? String(req.body.mood).trim().slice(0, 40) : existing.mood;

    if (!text && !image && !existing.poll?.options?.length) {
      return res.status(400).json({ message: 'Post must have text, image, or poll.' });
    }
    const imgErr = validateImage(image);
    if (imgErr) return res.status(imgErr.status).json({ message: imgErr.message });

    existing.text = text;
    existing.image = image;
    existing.mood = mood;
    existing.tags = extractTags(text);
    await existing.save();

    return res.json({ post: existing });
  } catch (err) {
    console.error('Update post error:', err.message);
    return res.status(500).json({ message: 'Failed to update post.' });
  }
});

// PATCH /api/posts/:id/pin (Owner-only pin toggle)
router.patch('/:id/pin', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const existing = await Post.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Post not found.' });
    if (String(existing.authorId) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Only the author can pin this post.' });
    }
    existing.pinned = !existing.pinned;
    await existing.save();
    return res.json({ post: existing });
  } catch (err) {
    console.error('Pin toggle error:', err.message);
    return res.status(500).json({ message: 'Failed to toggle pin.' });
  }
});

// PATCH /api/posts/:id/poll/vote (Single-choice vote inside posts collection)
router.patch('/:id/poll/vote', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const optionIndex = parseInt(req.body.optionIndex, 10);
    const post = await Post.findById(req.params.id);
    if (!post || !post.poll || !Array.isArray(post.poll.options)) {
      return res.status(404).json({ message: 'Poll not found.' });
    }
    if (Number.isNaN(optionIndex) || optionIndex < 0 || optionIndex >= post.poll.options.length) {
      return res.status(400).json({ message: 'Invalid poll option.' });
    }

    const u = req.user.username;
    post.poll.options.forEach((opt) => {
      opt.votes = opt.votes.filter((name) => name !== u);
    });
    post.poll.options[optionIndex].votes.push(u);
    post.markModified('poll');
    await post.save();

    return res.json({ post });
  } catch (err) {
    console.error('Poll vote error:', err.message);
    return res.status(500).json({ message: 'Failed to record vote.' });
  }
});

// DELETE /api/posts/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const existing = await Post.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Post not found.' });
    if (String(existing.authorId) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You can only delete your own posts.' });
    }
    await existing.deleteOne();
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      [{ $set: { points: { $max: [0, { $subtract: ['$points', 100] }] } } }],
      { new: true }
    ).select('points');
    return res.json({ deletedId: req.params.id, deltaPoints: -100, points: updatedUser?.points ?? 0 });
  } catch (err) {
    console.error('Delete post error:', err.message);
    return res.status(500).json({ message: 'Failed to delete post.' });
  }
});

// PATCH /api/posts/:id/like (Atomic toggle + symmetric +5 / -5 points)
router.patch('/:id/like', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const username = req.user.username;

    let post = await Post.findOneAndUpdate(
      { _id: req.params.id, likes: { $ne: username } },
      { $addToSet: { likes: username } },
      { new: true }
    );
    if (post) {
      const updatedUser = await User.findByIdAndUpdate(
        req.user.id,
        { $inc: { points: 5 } },
        { new: true }
      ).select('points');
      return res.json({ post, deltaPoints: 5, points: updatedUser?.points });
    }

    post = await Post.findOneAndUpdate(
      { _id: req.params.id, likes: username },
      { $pull: { likes: username } },
      { new: true }
    );
    if (!post) return res.status(404).json({ message: 'Post not found.' });

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $inc: { points: -5 } },
      { new: true }
    ).select('points');

    return res.json({ post, deltaPoints: -5, points: updatedUser?.points });
  } catch (err) {
    console.error('Like toggle error:', err.message);
    return res.status(500).json({ message: 'Failed to update like.' });
  }
});

// POST /api/posts/:id/comment
router.post('/:id/comment', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post ID.' });
    }
    const text = (req.body.text || '').trim();
    if (!text) return res.status(400).json({ message: 'Comment text cannot be empty.' });
    if (text.length > 500) return res.status(400).json({ message: 'Comment must be 500 characters or fewer.' });

    const post = await Post.findByIdAndUpdate(
      req.params.id,
      { $push: { comments: { username: req.user.username, text, createdAt: new Date() } } },
      { new: true }
    );
    if (!post) return res.status(404).json({ message: 'Post not found.' });

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { $inc: { points: 5 } },
      { new: true }
    ).select('points');

    return res.status(201).json({ post, deltaPoints: 5, points: updatedUser?.points });
  } catch (err) {
    console.error('Comment error:', err.message);
    return res.status(500).json({ message: 'Failed to add comment.' });
  }
});

// DELETE /api/posts/:id/comments/:commentId
router.delete('/:id/comments/:commentId', auth, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(req.params.commentId)) {
      return res.status(400).json({ message: 'Invalid post or comment ID.' });
    }
    const post = await Post.findOneAndUpdate(
      { _id: req.params.id, comments: { $elemMatch: { _id: req.params.commentId, username: req.user.username } } },
      { $pull: { comments: { _id: req.params.commentId, username: req.user.username } } },
      { new: true }
    );
    if (!post) return res.status(404).json({ message: 'Comment not found or not owned by you.' });
    return res.json({ post });
  } catch (err) {
    console.error('Delete comment error:', err.message);
    return res.status(500).json({ message: 'Failed to delete comment.' });
  }
});

module.exports = router;
