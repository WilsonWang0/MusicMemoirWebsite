const mongoose = require('mongoose');

const MemoirSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  lat: {
    type: Number,
    required: true
  },
  lng: {
    type: Number,
    required: true
  },
  time: {
    type: Date,
    default: Date.now
  },
  title: String,
  story: String
});

module.exports = mongoose.model('Memoir', MemoirSchema);