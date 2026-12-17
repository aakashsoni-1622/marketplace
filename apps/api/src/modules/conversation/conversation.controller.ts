
import type { RequestHandler } from 'express';

import {
  createConversation,
  getConversations,
  getConversation,
  updateConversation,
  deleteConversation,
  getConversationMessages,
} from './conversation.service.js';

import type {
  CreateConversationRequest,
  UpdateConversationRequest,
  ConversationIdParams,
  ListConversationsQuery,
  ListMessagesQuery,
} from './conversation.schemas.js';

export const create: RequestHandler = async (req, res, next) => {
  try {
    const conversation = await createConversation(
      req.auth!.userId,
      req.body as CreateConversationRequest,
    );

    res.status(201).json({
      conversation,
      message: 'Conversation created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (_req, res, next) => {
  try {
    const result = await getConversations(
      res.req.auth!.userId,
      res.locals.query as ListConversationsQuery,
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getById: RequestHandler = async (_req, res, next) => {
  try {
    const { conversationId } = res.locals.params as ConversationIdParams;

    const conversation = await getConversation(
      res.req.auth!.userId,
      conversationId,
    );

    res.status(200).json({ conversation });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const { conversationId } = res.locals.params as ConversationIdParams;

    const conversation = await updateConversation(
      req.auth!.userId,
      conversationId,
      req.body as UpdateConversationRequest,
    );

    res.status(200).json({
      conversation,
      message: 'Conversation updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (_req, res, next) => {
  try {
    const { conversationId } = res.locals.params as ConversationIdParams;

    await deleteConversation(
      res.req.auth!.userId,
      conversationId,
    );

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

export const listMessages: RequestHandler = async (_req, res, next) => {
  try {
    const { conversationId } = res.locals.params as ConversationIdParams;

    const result = await getConversationMessages(
      res.req.auth!.userId,
      conversationId,
      res.locals.query as ListMessagesQuery,
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
