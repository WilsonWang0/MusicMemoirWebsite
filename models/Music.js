// models/Music.js
const mongoose = require('mongoose');

const MusicSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true
  },
  artist: String,
  spotifyId: String,
  albumCover: String,
  previewUrl: String,
  spotifyUri: String,
  externalUrl: String,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Music', MusicSchema);