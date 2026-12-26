const express = require('express');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/users/leaderboard (Public top builders ranked by points)
router.get('/leaderboard', async (req, res) => {
  try {
    const users = await User.find()
      .sort({ points: -1, createdAt: 1 })
      .limit(10)
      .select('username points bio bannerColor avatarKey following')
      .lean();
    return res.json({ users });
  } catch (err) {
    console.error('Leaderboard error:', err.message);
    return res.status(500).json({ message: 'Failed to load leaderboard.' });
  }
});

// GET /api/users/:username (Public profile metadata)
router.get('/:username', async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username })
      .select('username points bio bannerColor avatarKey following createdAt')
      .lean();
    if (!user) return res.status(404).json({ message: 'User not found.' });
    return res.json({ user });
  } catch (err) {
    console.error('Profile fetch error:', err.message);
    return res.status(500).json({ message: 'Failed to load profile.' });
  }
});

// PATCH /api/users/me (Edit bio, bannerColor, avatarKey)
router.patch('/me', auth, async (req, res) => {
  try {
    const updates = {};
    if (req.body.bio !== undefined) {
      updates.bio = String(req.body.bio).trim().slice(0, 160);
    }
    if (req.body.bannerColor !== undefined) {
      const c = String(req.body.bannerColor).trim();
      if (/^#[0-9a-fA-F]{6}$/.test(c)) updates.bannerColor = c;
    }
    if (req.body.avatarKey !== undefined) {
      updates.avatarKey = String(req.body.avatarKey).trim().slice(0, 40);
    }

    const user = await User.findByIdAndUpdate(req.user.id, updates, { new: true })
      .select('username email points bio bannerColor avatarKey following');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    return res.json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        points: user.points,
        bio: user.bio,
        bannerColor: user.bannerColor,
        avatarKey: user.avatarKey,
        following: user.following,
      },
    });
  } catch (err) {
    console.error('Profile update error:', err.message);
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
});

// PATCH /api/users/:username/follow (Toggle following username)
router.patch('/:username/follow', auth, async (req, res) => {
  try {
    const target = String(req.params.username).trim();
    if (!target || target === req.user.username) {
      return res.status(400).json({ message: 'You cannot follow yourself.' });
    }
    const exists = await User.exists({ username: target });
    if (!exists) return res.status(404).json({ message: 'User not found.' });

    let me = await User.findOneAndUpdate(
      { _id: req.user.id, following: { $ne: target } },
      { $addToSet: { following: target } },
      { new: true }
    ).select('following');

    if (me) {
      return res.json({ following: me.following, isFollowing: true });
    }

    me = await User.findOneAndUpdate(
      { _id: req.user.id, following: target },
      { $pull: { following: target } },
      { new: true }
    ).select('following');

    return res.json({ following: me?.following || [], isFollowing: false });
  } catch (err) {
    console.error('Follow toggle error:', err.message);
    return res.status(500).json({ message: 'Failed to update follow status.' });
  }
});

module.exports = router;
