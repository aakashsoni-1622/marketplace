import {
  END,
  START,
  StateGraph,
} from '@langchain/langgraph';

import type { BaseCheckpointSaver } from '@langchain/langgraph';

import type { IntentClassificationService } from '../intent/intent-classification.service.js';

import { AssistantMessageState } from './assistant.state.js';

import { createClassifyIntentNode } from './nodes/classify-intent.node.js';
import { createQuestionNode } from './nodes/question.node.js';
import { createCaptureNode } from './nodes/capture.node.js';
import { createClarificationNode } from './nodes/clarification.node.js';
import { CaptureExtractionService, RagAnswerOptions } from '../../index.js';

export const createIntentAssistantGraph = (dependencies: {
  intentClassificationService: IntentClassificationService;
  captureExtractionService: CaptureExtractionService;
  answerQuestion: (input: RagAnswerOptions) => Promise<unknown>;
  checkpointer?: BaseCheckpointSaver;
}) => {
  const classifyIntentNode = createClassifyIntentNode(
    dependencies.intentClassificationService,
  );

  const questionNode = createQuestionNode(
    dependencies.answerQuestion,
  );

  const captureNode = createCaptureNode(
    dependencies.captureExtractionService,
  );

  const clarificationNode = createClarificationNode();

  const graph = new StateGraph(AssistantMessageState)
    .addNode('classify_intent', classifyIntentNode)
    .addNode('question', questionNode)
    .addNode('capture', captureNode)
    .addNode('clarification', clarificationNode)

    .addEdge(START, 'classify_intent')

    .addConditionalEdges(
      'classify_intent',
      (state) => state.intent?.intent ?? 'CLARIFICATION',
      {
        QUESTION: 'question',
        CAPTURE: 'capture',
        CLARIFICATION: 'clarification',
      },
    )

    .addEdge('question', END)
    .addEdge('capture', END)
    .addEdge('clarification', END);

  return graph.compile({
  checkpointer: dependencies.checkpointer,
});
};