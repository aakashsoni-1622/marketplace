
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
} from './note.controller.js';

import {
  createNoteRequestSchema,
  updateNoteRequestSchema,
  noteIdParamsSchema,
  listNotesQuerySchema,
} from './note.schemas.js';

export const noteRouter = Router();

// All note endpoints require an authenticated session.
noteRouter.use(requireSession);

// Create note
noteRouter.post(
  '/',
  requireCsrf,
  validate({ body: createNoteRequestSchema }),
  create,
);

// Get all notes
noteRouter.get(
  '/',
  validate({ query: listNotesQuerySchema }),
  list,
);

// Get note by ID
noteRouter.get(
  '/:noteId',
  validate({ params: noteIdParamsSchema }),
  getById,
);

// Update note
noteRouter.patch(
  '/:noteId',
  requireCsrf,
  validate({
    params: noteIdParamsSchema,
    body: updateNoteRequestSchema,
  }),
  update,
);

// Soft delete note
noteRouter.delete(
  '/:noteId',
  requireCsrf,
  validate({ params: noteIdParamsSchema }),
  remove,
);
