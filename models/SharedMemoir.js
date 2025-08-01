const mongoose = require('mongoose');

const SharedMemoirSchema = new mongoose.Schema({
  memoirId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Memoir',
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

module.exports = mongoose.model('SharedMemoir', SharedMemoirSchema);