
import {
  conversationRepository,
  messageRepository,
} from '../../config/database.js';

import { Errors } from '../../shared/errors.js';

import type {
  CreateConversationRequest,
  UpdateConversationRequest,
  ListConversationsQuery,
  ListMessagesQuery,
} from './conversation.schemas.js';

export async function createConversation(
  userId: number,
  input: CreateConversationRequest,
) {
  return conversationRepository.create({
    userId,
    title: input.title,
  });
}

export async function getConversations(
  userId: number,
  query: ListConversationsQuery,
) {
  const offset = (query.page - 1) * query.limit;

  // Fetch one extra record to determine whether another page exists.
  const conversations = await conversationRepository.findManyByUser(
    userId,
    query.limit + 1,
    offset,
  );

  const hasMore = conversations.length > query.limit;

  return {
    conversations: hasMore
      ? conversations.slice(0, query.limit)
      : conversations,
    page: query.page,
    limit: query.limit,
    hasMore,
  };
}

export async function getConversation(
  userId: number,
  conversationId: number,
) {
  const conversation = await conversationRepository.findById(
    conversationId,
    userId,
  );

  if (!conversation) {
    throw Errors.notFound('Conversation not found');
  }

  return conversation;
}

export async function updateConversation(
  userId: number,
  conversationId: number,
  input: UpdateConversationRequest,
) {
  const conversation = await conversationRepository.updateTitle(
    conversationId,
    userId,
    input.title,
  );

  if (!conversation) {
    throw Errors.notFound('Conversation not found');
  }

  return conversation;
}

export async function deleteConversation(
  userId: number,
  conversationId: number,
): Promise<void> {
  const deleted = await conversationRepository.delete(
    conversationId,
    userId,
  );

  if (!deleted) {
    throw Errors.notFound('Conversation not found');
  }
}

export async function getConversationMessages(
  userId: number,
  conversationId: number,
  query: ListMessagesQuery,
) {
  // Verify ownership before returning conversation messages.
  await getConversation(userId, conversationId);

  const offset = (query.page - 1) * query.limit;

  const [messages, total] = await Promise.all([
    messageRepository.findManyByConversation(
      conversationId,
      userId,
      query.limit,
      offset,
    ),
    messageRepository.countByConversation(conversationId, userId),
  ]);

  return {
    messages,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
