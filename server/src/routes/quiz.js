import express from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { generateQuiz } from '../services/quizGenerator.js';

const router = express.Router();

const RoadmapStepSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  description: z.string(),
  status: z.enum(['locked', 'unlocked', 'completed']),
  topics: z.array(z.string()).min(1),
});

const QuizRequestSchema = z.object({
  step: RoadmapStepSchema,
  parentTopic: z.string().min(1),
});

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/', validateBody(QuizRequestSchema), asyncHandler(async (req, res) => {
  const { step, parentTopic } = req.body;
  const quiz = await generateQuiz(step, parentTopic);
  res.json(quiz);
}));

export default router;
