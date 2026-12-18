
import { Router } from 'express';

import { approveToolExecutionHandler, askAssistantHandler, previewCaptureHandler, processAssistantMessageHandler, rejectToolExecutionHandler } from './assistant.controller.js';
import { askAssistantRequestSchema, assistantMessageSchema, captureRequestSchema, toolExecutionIdParamsSchema } from './assistant.schemas.js';

import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';
import { requireCsrf } from '../../middleware/csrf.js';

export const assistantRouter = Router();

assistantRouter.use(requireSession);

assistantRouter.post(
  '/capture',
  requireSession,
  requireCsrf,
  validate({
    body: captureRequestSchema,
  }),
  previewCaptureHandler,
);

assistantRouter.post(
  '/ask',
  requireSession,
  requireCsrf,
  validate({
    body: askAssistantRequestSchema,
  }),
  askAssistantHandler,
);

assistantRouter.post(
  '/message',
  requireSession,
  requireCsrf,
  validate({
    body: assistantMessageSchema,
  }),
  processAssistantMessageHandler,
);

assistantRouter.post(
  '/tool-executions/:toolExecutionId/reject',
  requireCsrf,
  validate({
    params: toolExecutionIdParamsSchema,
  }),
  rejectToolExecutionHandler,
);

assistantRouter.post(
  '/tool-executions/:toolExecutionId/approve',
  requireCsrf,
  validate({
    params: toolExecutionIdParamsSchema,
  }),
  approveToolExecutionHandler,
);