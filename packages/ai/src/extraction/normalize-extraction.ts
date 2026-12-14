
import type {
  CaptureExtraction,
} from './extraction.schemas.js';

const emptyToNull = (
  value: string | null,
): string | null => {
  return value?.trim() ? value.trim() : null;
};

export const normalizeExtraction = (
  extraction: CaptureExtraction,
): CaptureExtraction => {
  return {
    ...extraction,

    notes: extraction.notes.map((note) => ({
      ...note,
      category: emptyToNull(note.category),
    })),

    tasks: extraction.tasks.map((task) => ({
      ...task,
      description: emptyToNull(task.description),
    })),

    reminders: extraction.reminders.map((reminder) => ({
      ...reminder,
      description: emptyToNull(reminder.description),
      recurrenceRule: emptyToNull(reminder.recurrenceRule),
      timezone: emptyToNull(reminder.timezone),
    })),
  };
};
