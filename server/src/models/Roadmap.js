import mongoose from 'mongoose';

const StepSchema = new mongoose.Schema({
  id: { type: Number, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  status: { type: String, required: true, enum: ['locked', 'unlocked', 'completed'] },
  topics: { type: [String], required: true },
});

const RoadmapSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, default: 'anonymous' },
  topic: { type: String, required: true },
  level: { type: String, required: true, enum: ['beginner', 'intermediate', 'advanced'] },
  goal: { type: String, required: true, enum: ['academics', 'interview'] },
  steps: { type: [StepSchema], required: true },
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

const Roadmap = mongoose.model('Roadmap', RoadmapSchema);
export default Roadmap;
