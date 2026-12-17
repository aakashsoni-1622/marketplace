import {
  END,
  START,
  StateGraph,
} from '@langchain/langgraph';

import type { HybridRetrievalService } from '../retrieval/hybrid-retrieval.service.js';
import type { AnswerGenerationService } from '../answer/answer-generation.service.js';
import type { CitationValidationService } from '../answer/citation-validation.service.js';

import { AssistantState } from './assistant.state.js';

import { createRetrieveContextNode } from './nodes/retrieve-context.node.js';
import { createGenerateAnswerNode } from './nodes/generate-answer.node.js';
import { createValidateCitationsNode } from './nodes/validate-citations.node.js';

export const createAssistantGraph = (dependencies: {
  retrievalService: HybridRetrievalService;
  answerGenerationService: AnswerGenerationService;
  citationValidationService: CitationValidationService;
}) => {
  const retrieveContextNode = createRetrieveContextNode(
    dependencies.retrievalService,
  );

  const generateAnswerNode = createGenerateAnswerNode(
    dependencies.answerGenerationService,
  );

  const validateCitationsNode = createValidateCitationsNode(
    dependencies.citationValidationService,
  );

  const graph = new StateGraph(AssistantState)
    .addNode('retrieve_context', retrieveContextNode)
    .addNode('generate_answer', generateAnswerNode)
    .addNode('validate_citations', validateCitationsNode)

    .addEdge(START, 'retrieve_context')
    .addEdge('retrieve_context', 'generate_answer')
    .addEdge('generate_answer', 'validate_citations')
    .addEdge('validate_citations', END);

  return graph.compile();
};