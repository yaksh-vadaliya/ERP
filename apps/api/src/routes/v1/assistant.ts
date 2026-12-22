import { Router } from 'express';
import { z } from 'zod';
import { answerQuestion } from '../../lib/assistant.js';
import { asyncHandler } from '../../lib/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { validateBody } from '../../middleware/validate.js';

export const assistantRouter = Router();

const questionSchema = z.object({ question: z.string().trim().min(1, 'Type a question').max(300) });

assistantRouter.use(requireAuth);

// Permissions are checked per question inside answerQuestion.
assistantRouter.post(
  '/ask',
  validateBody(questionSchema),
  asyncHandler(async (req, res) => {
    res.json({ data: await answerQuestion(req.body.question, req.auth!.permissions) });
  })
);
