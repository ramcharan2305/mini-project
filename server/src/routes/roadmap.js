import express from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { generateRoadmap } from '../services/roadmapGenerator.js';

const router = express.Router();

const RoadmapRequestSchema = z.object({
  topic: z.string().min(1),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  goal: z.enum(['academics', 'interview']),
});

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/', validateBody(RoadmapRequestSchema), asyncHandler(async (req, res) => {
  const { topic, level, goal } = req.body;
  const roadmap = await generateRoadmap(topic, level, goal);
  res.json(roadmap);
}));

export default router;
