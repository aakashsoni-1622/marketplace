
import {
  END,
  START,
  StateGraph,
} from '@langchain/langgraph';

import type { BaseCheckpointSaver } from '@langchain/langgraph';

import type { IntentClassificationService } from '../intent/intent-classification.service.js';

import type {
  AIProvider,
} from '../../providers/ai-provider.interface.js';

import type {
  ToolRegistry,
} from '../tools/tool-registry.js';

import { AssistantMessageState } from './assistant.state.js';

import { createClassifyIntentNode } from './nodes/classify-intent.node.js';
import { createCaptureNode } from './nodes/capture.node.js';
import { createClarificationNode } from './nodes/clarification.node.js';
import { createActionNode } from './nodes/action.node.js';

import {
  CaptureExtractionService,
  RagAnswerOptions,
} from '../../index.js';
import { createQuestionNode } from '../../rag/graph/nodes/question.node.js';

export const createIntentAssistantGraph = (dependencies: {
  intentClassificationService: IntentClassificationService;
  captureExtractionService: CaptureExtractionService;
  answerQuestion: (input: RagAnswerOptions) => Promise<unknown>;

  aiProvider: AIProvider;
  toolRegistry: ToolRegistry;

  checkpointer?: BaseCheckpointSaver;
}) => {
  const classifyIntentNode = createClassifyIntentNode(
    dependencies.intentClassificationService,
  );

  const questionNode = createQuestionNode({
  aiProvider: dependencies.aiProvider,
  toolRegistry: dependencies.toolRegistry,
  answerQuestion: dependencies.answerQuestion,
});

  const captureNode = createCaptureNode(
    dependencies.captureExtractionService,
  );

  const clarificationNode = createClarificationNode();

  const actionNode = createActionNode({
    aiProvider: dependencies.aiProvider,
    toolRegistry: dependencies.toolRegistry,
  });

  const graph = new StateGraph(AssistantMessageState)
    .addNode('classify_intent', classifyIntentNode)
    .addNode('question', questionNode)
    .addNode('capture', captureNode)
    .addNode('action', actionNode)
    .addNode('clarification', clarificationNode)

    .addEdge(START, 'classify_intent')

    .addConditionalEdges(
      'classify_intent',
      (state) => state.intent?.intent ?? 'CLARIFICATION',
      {
        QUESTION: 'question',
        CAPTURE: 'capture',
        ACTION: 'action',
        CLARIFICATION: 'clarification',
      },
    )

    .addEdge('question', END)
    .addEdge('capture', END)
    .addEdge('action', END)
    .addEdge('clarification', END);

  return graph.compile({
    checkpointer: dependencies.checkpointer,
  });
};
