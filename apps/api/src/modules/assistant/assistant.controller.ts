
import type { RequestHandler } from 'express';

import { previewCapture } from './assistant.service.js';
import type { CaptureRequest } from './assistant.schemas.js';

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
