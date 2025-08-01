// models/SharedMusic.js
const mongoose = require('mongoose');

const SharedMusicSchema = new mongoose.Schema({
  musicId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Music',
    required: true
  },
  sharedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sharedWith: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  sharedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('SharedMusic', SharedMusicSchema);