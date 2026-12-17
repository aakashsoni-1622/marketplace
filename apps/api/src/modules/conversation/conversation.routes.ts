
import { Router } from 'express';

import { requireCsrf } from '../../middleware/csrf.js';
import { requireSession } from '../../middleware/require-session.js';
import { validate } from '../../middleware/validate.js';

import {
  create,
  list,
  getById,
  update,
  remove,
  listMessages,
} from './conversation.controller.js';

import {
  createConversationRequestSchema,
  updateConversationRequestSchema,
  conversationIdParamsSchema,
  listConversationsQuerySchema,
  listMessagesQuerySchema,
} from './conversation.schemas.js';

export const conversationRouter = Router();

conversationRouter.use(requireSession);

// Create a conversation.
conversationRouter.post(
  '/',
  requireCsrf,
  validate({ body: createConversationRequestSchema }),
  create,
);

// List the authenticated user's conversations.
conversationRouter.get(
  '/',
  validate({ query: listConversationsQuerySchema }),
  list,
);

// Get messages for a conversation.
conversationRouter.get(
  '/:conversationId/messages',
  validate({
    params: conversationIdParamsSchema,
    query: listMessagesQuerySchema,
  }),
  listMessages,
);

// Get one conversation.
conversationRouter.get(
  '/:conversationId',
  validate({ params: conversationIdParamsSchema }),
  getById,
);

// Rename a conversation.
conversationRouter.patch(
  '/:conversationId',
  requireCsrf,
  validate({
    params: conversationIdParamsSchema,
    body: updateConversationRequestSchema,
  }),
  update,
);

// Delete a conversation.
conversationRouter.delete(
  '/:conversationId',
  requireCsrf,
  validate({ params: conversationIdParamsSchema }),
  remove,
);
