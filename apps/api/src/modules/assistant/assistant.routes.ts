
import { Router } from 'express';

import { previewCaptureHandler } from './assistant.controller.js';
import { captureRequestSchema } from './assistant.schemas.js';

import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';

export const assistantRouter = Router();

assistantRouter.use(requireSession);

assistantRouter.post(
  '/capture',
  validate({
    body: captureRequestSchema,
  }),
  previewCaptureHandler,
);
