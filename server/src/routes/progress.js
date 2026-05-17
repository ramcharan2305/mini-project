import express from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import QuizResult from '../models/QuizResult.js';

const router = express.Router();

const ProgressRequestSchema = z.object({
  deviceId: z.string().optional(),
  stepId: z.number().int(),
  score: z.number().min(0).max(100),
});

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.post('/', validateBody(ProgressRequestSchema), asyncHandler(async (req, res) => {
  const { deviceId, stepId, score } = req.body;
  await QuizResult.create({
    deviceId: deviceId?.trim() || 'anonymous',
    stepId,
    score,
    takenAt: new Date(),
  });
  res.json({ ok: true });
}));

export default router;
