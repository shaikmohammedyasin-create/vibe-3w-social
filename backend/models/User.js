const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 30,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    points: {
      type: Number,
      default: 50,
    },
    bio: {
      type: String,
      default: '',
      maxlength: 160,
    },
    bannerColor: {
      type: String,
      default: '#f1ecff',
      maxlength: 24,
    },
    avatarKey: {
      type: String,
      default: '',
      maxlength: 40,
    },
    following: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true, collection: 'users' }
);

module.exports = mongoose.model('User', userSchema);
