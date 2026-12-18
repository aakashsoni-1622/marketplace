
import type { RequestHandler } from 'express';
import { approveToolExecution, askAssistant, processAssistantMessage, rejectToolExecution } from './assistant.service.js';
import { previewCapture } from './assistant.service.js';
import type { AssistantMessageRequest, CaptureRequest } from './assistant.schemas.js';
import { Errors } from '../../shared/errors.js';

export const previewCaptureHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await previewCapture(
      req.body as CaptureRequest,
    );

    res.status(200).json({
      message: 'Capture extraction completed successfully',
      data: result.extraction,
      metadata: result.metadata,
    });
  } catch (error) {
    next(error);
  }
};

export const askAssistantHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const result = await askAssistant(
      req.auth!.userId,
      req.body,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const processAssistantMessageHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
   const idempotencyKey = req.get('Idempotency-Key');

    if (!idempotencyKey) {
      throw Errors.badRequest(
        'Idempotency-Key header is required',
      );
    }
    const result = await processAssistantMessage(
      req.auth!.userId,
      req.body as AssistantMessageRequest,
      idempotencyKey,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectToolExecutionHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { toolExecutionId } = res.locals.params as {
      toolExecutionId: number;
    };

    const result = await rejectToolExecution(
      req.auth!.userId,
      toolExecutionId,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const approveToolExecutionHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const { toolExecutionId } = res.locals.params as {
      toolExecutionId: number;
    };

    const result = await approveToolExecution(
      req.auth!.userId,
      toolExecutionId,
    );

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};