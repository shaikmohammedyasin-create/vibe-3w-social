require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Post = require('./models/Post');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB for seeding...');

  const passwordHash = await bcrypt.hash('demo123', 10);

  const demoUsers = [
    {
      username: 'yasin_dev', email: 'yasin@demo.dev', password: passwordHash, points: 255,
      bio: 'B.Tech CSE builder crafting crisp full-stack & AI apps.', bannerColor: '#f1ecff',
      following: ['ananya_ui', 'arjun_mern', 'priya_builds'],
    },
    {
      username: 'ananya_ui', email: 'ananya@demo.dev', password: passwordHash, points: 180,
      bio: 'Design systems, pastel palettes & micro-interactions.', bannerColor: '#ffeaf3',
      following: ['yasin_dev', 'priya_builds'],
    },
    {
      username: 'arjun_mern', email: 'arjun@demo.dev', password: passwordHash, points: 145,
      bio: 'Node.js, MongoDB indexing & clean REST APIs.', bannerColor: '#e7f4ff',
      following: ['yasin_dev', 'ananya_ui'],
    },
    {
      username: 'priya_builds', email: 'priya@demo.dev', password: passwordHash, points: 120,
      bio: 'Shipping weekend full-stack projects on Render + Vercel.', bannerColor: '#e6f9f0',
      following: ['yasin_dev'],
    },
  ];

  const userDocs = [];
  for (const u of demoUsers) {
    let existing = await User.findOne({ email: u.email });
    if (!existing) existing = await User.create(u);
    userDocs.push(existing);
  }

  const count = await Post.countDocuments();
  if (count > 0) {
    console.log(`Posts collection already has ${count} posts. Skipping duplicate seed.`);
    await mongoose.disconnect();
    return;
  }

  const [yasin, ananya, arjun, priya] = userDocs;
  const now = Date.now();

  const samplePosts = [
    {
      authorId: yasin._id,
      username: yasin.username,
      mood: 'Shipping',
      pinned: true,
      text: 'Welcome to vibe.! Crisp light-mode UI, pure CSS (zero Tailwind), strictly 2 MongoDB collections (users & posts), polls, activity alerts, and atomic like/unlike points. #fullstack #mern #shipping',
      image: '/assets/post-desk.jpg',
      tags: ['#fullstack', '#mern', '#shipping'],
      poll: {
        question: 'Which vibe. feature is your favorite?',
        options: [
          { text: 'Polls & mood stickers', votes: ['ananya_ui', 'priya_builds'] },
          { text: 'Atomic points & leaderboard', votes: ['arjun_mern'] },
          { text: '3-col layout & soft dark mode', votes: ['yasin_dev'] },
        ],
      },
      likes: ['ananya_ui', 'arjun_mern', 'priya_builds'],
      comments: [
        { username: 'ananya_ui', text: 'The rounded pastel cards and cloud mascot feel super inviting!', createdAt: new Date(now - 2 * 60 * 1000) },
        { username: 'arjun_mern', text: 'Clean atomic findOneAndUpdate for likes & comments too.', createdAt: new Date(now - 60 * 1000) },
      ],
      createdAt: new Date(now - 12 * 60 * 1000),
    },
    {
      authorId: ananya._id,
      username: ananya.username,
      mood: 'Design',
      text: 'Swapped raw emojis for crisp 1.8px stroke inline SVGs and pastel swatch accents. Small spacing tweaks change the entire rhythm of a feed. #design #css #ui',
      image: '/assets/post-wireframes.jpg',
      tags: ['#design', '#css', '#ui'],
      likes: ['yasin_dev', 'priya_builds'],
      comments: [
        { username: 'priya_builds', text: 'That lavender + amber pairing is so calm to scan!', createdAt: new Date(now - 28 * 60 * 1000) },
      ],
      createdAt: new Date(now - 45 * 60 * 1000),
    },
    {
      authorId: arjun._id,
      username: arjun.username,
      mood: 'Learning',
      text: 'Quick tip: validating mongoose.isValidObjectId before every query prevents CastError 500s in Express APIs. Huge win for clean error handling. #nodejs #mongodb',
      image: '',
      tags: ['#nodejs', '#mongodb'],
      likes: ['yasin_dev', 'ananya_ui'],
      comments: [],
      createdAt: new Date(now - 3 * 3600 * 1000),
    },
    {
      authorId: priya._id,
      username: priya.username,
      mood: 'Celebrating',
      text: 'First full-stack demo deployed on Render + Vercel + MongoDB Atlas with strict CORS allowlists and zero issues! #deploy #fullstack',
      image: '',
      tags: ['#deploy', '#fullstack'],
      likes: ['yasin_dev', 'arjun_mern', 'ananya_ui'],
      comments: [
        { username: 'yasin_dev', text: 'Huge congrats Priya! Dropping my deploy right after this.', createdAt: new Date(now - 5 * 3600 * 1000) },
      ],
      createdAt: new Date(now - 6 * 3600 * 1000),
    },
  ];

  await Post.insertMany(samplePosts);
  console.log('Seeded 4 demo users and 4 vibe. posts (including pinned + poll)!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
