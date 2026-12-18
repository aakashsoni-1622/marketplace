import {
  aiProvider,
  ToolRegistry,
  ToolCallingService,
} from '@marketplace/ai';

import { createAssistantTools } from './assistant-tools.factory.js';

export const createAssistantToolRuntime = (userId: number) => {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error('Invalid userId for assistant tool runtime');
  }

  // Create a fresh registry for this authenticated user.
  const registry = new ToolRegistry();

  // Register all tools with this user's dependencies.
  const tools = createAssistantTools(userId);

  for (const tool of tools) {
    registry.register(tool);
  }

  // Create the tool-calling service for this request.
  const toolCallingService = new ToolCallingService(
    aiProvider,
    registry,
  );

  return {
    registry,
    toolCallingService,
  };
};