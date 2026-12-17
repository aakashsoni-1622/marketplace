import { Annotation } from '@langchain/langgraph';

import type {
  RagAnswerResult,
  RagSource,
} from '../answer/answer.types.js';

export interface GeneratedAnswer {
  answer: string;
  citedSourceNumbers: number[];
  insufficientContext: boolean;
  model: string;
}

export const AssistantState = Annotation.Root({
  userId: Annotation<number>(),

  question: Annotation<string>(),

  limit: Annotation<number | undefined>(),

  sources: Annotation<RagSource[]>(),

  retrievedChunks: Annotation<number>(),

  retrievalModel: Annotation<string>(),

  generatedAnswer: Annotation<GeneratedAnswer>(),

  result: Annotation<RagAnswerResult | null>(),
});

export type AssistantStateType = typeof AssistantState.State;