import mongoose from 'mongoose';

const QuizResultSchema = new mongoose.Schema({
  deviceId: { type: String, required: true, default: 'anonymous' },
  stepId: { type: Number, required: true },
  score: { type: Number, required: true },
  takenAt: { type: Date, required: true, default: () => new Date() },
});

const QuizResult = mongoose.model('QuizResult', QuizResultSchema);
export default QuizResult;
