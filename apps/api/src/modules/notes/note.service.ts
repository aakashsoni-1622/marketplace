
import { noteRepository } from '../../config/database.js';
import { Errors } from '../../shared/errors.js';

import type {
  CreateNoteRequest,
  UpdateNoteRequest,
  ListNotesQuery,
} from './note.schemas.js';

export async function createNote(
  userId: number,
  input: CreateNoteRequest,
) {
  return noteRepository.create({
    userId,
    title: input.title,
    content: input.content,
    contentFormat: input.contentFormat,
    category: input.category,
  });
}

export async function getNote(
  userId: number,
  noteId: number,
) {
  const note = await noteRepository.findById(userId, noteId);

  if (!note) {
    throw Errors.notFound('Note not found');
  }

  return note;
}

export async function getNotes(
  userId: number,
  query: ListNotesQuery,
) {
  return noteRepository.list({
    userId,
    page: query.page,
    limit: query.limit,
    search: query.search,
    category: query.category,
    status: query.status,
  });
}

export async function updateNote(
  userId: number,
  noteId: number,
  input: UpdateNoteRequest,
) {
  const note = await noteRepository.update(
    userId,
    noteId,
    input,
  );

  if (note) {
    return note;
  }

  // Distinguish a stale version from a missing/inaccessible note.
  if (input.expectedVersion !== undefined) {
    const existingNote = await noteRepository.findById(
      userId,
      noteId,
    );

    if (existingNote) {
      throw Errors.conflict(
        'Note has been modified. Please refresh and try again.',
      );
    }
  }

  throw Errors.notFound('Note not found');
}

export async function deleteNote(
  userId: number,
  noteId: number,
): Promise<void> {
  const deleted = await noteRepository.softDelete(userId, noteId);

  if (!deleted) {
    throw Errors.notFound('Note not found');
  }
}
