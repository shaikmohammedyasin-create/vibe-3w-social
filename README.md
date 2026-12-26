# vibe. — Mini Social Post Application

A clean, consumer-grade social feed built with **React.js (Vite)**, **Node.js / Express**, **MongoDB (Mongoose)**, and **100% plain CSS (zero TailwindCSS)**.

## Live Links & Reviewer Quick-Start

| Resource | URL |
|---|---|
| **Public GitHub Repo** | https://github.com/shaikmohammedyasin-create/vibe-3w-social |
| **Live Frontend (Vercel)** | https://frontend-chi-ivory-51.vercel.app |
| **Live Backend (Render)** | https://vibe-3w-social.onrender.com (`/api/health`) |
| **Backend Blueprint** | [`render.yaml`](./render.yaml) |

- **Hard rules verified:** Strictly **2** MongoDB collections (`users` & `posts`) · **0** TailwindCSS anywhere · Zero committed `.env` / `node_modules` / `dist`.
- **One-click Demo Logins:** `@yasin_dev` (`yasin@demo.dev` / `demo123`), `@ananya_ui` (`ananya@demo.dev` / `demo123`).

## Architecture

```mermaid
flowchart LR
  UI["React + Vite Frontend (Plain CSS)"] -->|"REST + Bearer JWT"| API["Express API + Rate Limiter"]
  API -->|"Mongoose ODM"| U[("MongoDB: users")]
  API -->|"Mongoose ODM"| P[("MongoDB: posts")]
```

## Database Schema (Strictly 2 Collections)

| Collection | Key Fields |
|---|---|
| `users` | `username`, `email`, `password` (bcrypt), `points`, `bio`, `bannerColor`, `avatarKey`, `following: [String]` |
| `posts` | `authorId`, `username`, `text`, `image`, `mood`, `tags`, `pinned`, `poll: { question, options: [{ text, votes: [String] }] }`, `likes: [String]`, `comments: [{ username, text, createdAt }]` |

## API Endpoints

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/signup` / `/login` | Auth + 7d JWT |
| `GET` | `/api/posts?page=1&limit=10&sort=latest\|liked\|discussed` | Public feed with pagination & sort |
| `GET` | `/api/posts/:id` | Single-post permalink |
| `POST` | `/api/posts` | Create text, image, and/or poll post |
| `PATCH` | `/api/posts/:id` | Owner-only edit |
| `PATCH` | `/api/posts/:id/pin` | Owner-only pin toggle |
| `PATCH` | `/api/posts/:id/poll/vote` | Cast/switch poll vote |
| `PATCH` | `/api/posts/:id/like` | Atomic like/unlike (`+5` / `-5` pts) |
| `POST` | `/api/posts/:id/comment` | Add comment (`+5` pts) |
| `DELETE` | `/api/posts/:id/comments/:commentId` | Owner-only delete comment |
| `DELETE` | `/api/posts/:id` | Owner-only delete post (`-100` pts clamped `>= 0`) |
| `GET` | `/api/users/leaderboard` | Top builders ranked by points |
| `GET` | `/api/users/:username` | Public profile |
| `PATCH` | `/api/users/me` | Edit bio, banner color, avatar |
| `PATCH` | `/api/users/:username/follow` | Follow / unfollow toggle |

## Quick Start & Testing

```bash
# Backend
cd backend && npm install
cp .env.example .env   # add MONGO_URI, JWT_SECRET (>=16 chars), FRONTEND_URL
npm run seed           # seeds 4 demo users + 4 posts (demo: yasin@demo.dev / demo123)
npm run dev

# Smoke test (in a second terminal while server is running)
cd backend && npm run test:smoke

# Frontend
cd frontend && npm install
cp .env.example .env   # add VITE_API_URL=http://localhost:5000
npm run dev
```

## Security & Engineering Highlights
- Zero TailwindCSS — 100% plain CSS with responsive 3-column desktop shell & soft dark mode.
- Atomic `findOneAndUpdate` like/unlike with symmetric `+5 / -5` points preventing points farming.
- In-memory rate limiter (`backend/middleware/rateLimit.js`) on auth, user, and post routes.
- Strict CORS allowlist, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` headers, and `mongoose.isValidObjectId` checks.

## 2-Minute Demo Walkthrough
1. **Guest Browse (0:00–0:20):** Open the live URL to show the public feed, pastel Stories strip, hero mascot card, and pure CSS light/dark theme toggle.
2. **One-Click Auth (0:20–0:35):** Click **Sign in**, then tap **@yasin_dev** (or **@ananya_ui** to switch users instantly).
3. **Create Post + Poll (0:35–1:00):** Write a short note with a `#hashtag`, pick a mood sticker, attach an image or 2-option poll, and hit `Ctrl+Enter`.
4. **Likes & Comments (1:00–1:30):** Like a post (atomic `+5` / `-5` pts), click the overlapping **"Liked by"** stack to inspect exact usernames, and leave a comment.
5. **Architecture Proof (1:30–2:00):** Open MongoDB Atlas to confirm strictly **2 collections** (`users` and `posts`), and run `npm run test:smoke` to show all 10 API checks green.
