
import type { RequestHandler } from 'express';

import {
  createNote,
  getNote,
  getNotes,
  updateNote,
  deleteNote,
} from './note.service.js';

import type {
  CreateNoteRequest,
  UpdateNoteRequest,
  ListNotesQuery,
} from './note.schemas.js';

export const create: RequestHandler = async (req, res, next) => {
  try {
    const note = await createNote(
      req.auth!.userId,
      req.body as CreateNoteRequest,
    );

    res.status(201).json({
      note,
      message: 'Note created successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const list: RequestHandler = async (req, res, next) => {
  try {
    const result = await getNotes(
      req.auth!.userId,
      req.query as unknown as ListNotesQuery,
    );

    res.status(200).json({
      ...result,
      totalPages: Math.ceil(result.total / result.limit),
    });
  } catch (error) {
    next(error);
  }
};

export const getById: RequestHandler = async (req, res, next) => {
  try {
    const note = await getNote(
      req.auth!.userId,
      Number(req.params.noteId),
    );

    res.status(200).json({ note });
  } catch (error) {
    next(error);
  }
};

export const update: RequestHandler = async (req, res, next) => {
  try {
    const note = await updateNote(
      req.auth!.userId,
      Number(req.params.noteId),
      req.body as UpdateNoteRequest,
    );

    res.status(200).json({
      note,
      message: 'Note updated successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const remove: RequestHandler = async (req, res, next) => {
  try {
    await deleteNote(
      req.auth!.userId,
      Number(req.params.noteId),
    );

    res.status(204).send();
  } catch (error) {
    next(error);
  }
};
