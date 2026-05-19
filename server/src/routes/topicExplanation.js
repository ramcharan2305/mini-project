import express from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { getTopicExplanation } from '../services/explanationGenerator.js';

const router = express.Router();

const RoadmapStepSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  description: z.string(),
  status: z.enum(['locked', 'unlocked', 'completed']),
  topics: z.array(z.string()).min(1),
});

const TopicExplanationRequestSchema = z.object({
  step: RoadmapStepSchema,
  parentTopic: z.string().min(1),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional().default('beginner'),
});

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/', validateBody(TopicExplanationRequestSchema), asyncHandler(async (req, res) => {
  const { step, parentTopic, level } = req.body;
  const content = await getTopicExplanation(step, parentTopic, level);
  res.json(content);
}));

export default router;
