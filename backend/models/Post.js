const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const pollOptionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 80 },
    votes: { type: [String], default: [] },
  },
  { _id: true }
);

const postSchema = new mongoose.Schema(
  {
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    username: { type: String, required: true, trim: true },
    text: { type: String, default: '', trim: true, maxlength: 2000 },
    image: { type: String, default: '', trim: true },
    mood: { type: String, default: '', trim: true, maxlength: 40 },
    tags: { type: [String], default: [] },
    pinned: { type: Boolean, default: false },
    poll: {
      question: { type: String, default: '', trim: true, maxlength: 160 },
      options: { type: [pollOptionSchema], default: [] },
    },
    likes: { type: [String], default: [] },
    comments: { type: [commentSchema], default: [] },
  },
  { timestamps: true, collection: 'posts' }
);

postSchema.index({ pinned: -1, createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
