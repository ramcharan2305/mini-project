import mongoose from 'mongoose';

const TopicContentCacheSchema = new mongoose.Schema({
  cacheKey: { type: String, required: true, unique: true },
  version: { type: Number, required: true, default: 1 },
  content: { type: Array, required: true, default: [] },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

const TopicContentCache = mongoose.model('TopicContentCache', TopicContentCacheSchema);
export default TopicContentCache;
