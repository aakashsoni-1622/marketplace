
import type {
  Prisma,
  PrismaClient,
  Note as PrismaNote,
  NoteStatus,
  NoteContentFormat,
  NoteIndexingStatus,
} from '../generated/prisma/client.js';

export interface NoteRecord {
  id: number;
  userId: number;
  title: string;
  content: string;
  contentFormat: NoteContentFormat;
  category: string | null;
  summary: string | null;
  status: NoteStatus;
  version: number;
  indexingStatus: NoteIndexingStatus;
  indexingError: string | null;
  indexedVersion: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface CreateNoteInput {
  userId: number;
  title: string;
  content: string;
  contentFormat?: NoteContentFormat;
  category?: string | null;
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
  contentFormat?: NoteContentFormat;
  category?: string | null;
  status?: NoteStatus;

  // Optional optimistic concurrency check
  expectedVersion?: number;
}

export interface ListNotesInput {
  userId: number;
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  status?: NoteStatus;
}

export interface NoteListResult {
  notes: NoteRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface NoteRepository {
  create(input: CreateNoteInput): Promise<NoteRecord>;

  findById(
    userId: number,
    noteId: number,
  ): Promise<NoteRecord | null>;

  list(input: ListNotesInput): Promise<NoteListResult>;

  update(
    userId: number,
    noteId: number,
    input: UpdateNoteInput,
  ): Promise<NoteRecord | null>;

  softDelete(
    userId: number,
    noteId: number,
  ): Promise<boolean>;
}

class PrismaNoteRepository implements NoteRepository {
  constructor(private readonly prisma: PrismaClient) {}

 async create(input: CreateNoteInput): Promise<NoteRecord> {
  return this.prisma.$transaction(async (tx) => {
    const note = await tx.note.create({
      data: {
        userId: input.userId,
        title: input.title,
        content: input.content,
        contentFormat: input.contentFormat ?? 'PLAIN_TEXT',
        category: input.category ?? null,
      },
    });

    await tx.outboxEvent.create({
      data: {
        eventType: 'NOTE_INDEX_REQUESTED',

        dedupeKey: `note-index-${note.noteId}-v${note.version}`,

        payload: {
          noteId: note.noteId,
          userId: note.userId,
          expectedVersion: note.version,
        },
      },
    });

    return toNoteRecord(note);
  });
}

  async findById(
    userId: number,
    noteId: number,
  ): Promise<NoteRecord | null> {
    const note = await this.prisma.note.findFirst({
      where: {
        noteId,
        userId,
        deletedAt: null,
      },
    });

    return note ? toNoteRecord(note) : null;
  }

  async list(input: ListNotesInput): Promise<NoteListResult> {
    const page = Math.max(1, input.page ?? 1);
    const limit = Math.min(100, Math.max(1, input.limit ?? 20));

    const where: Prisma.NoteWhereInput = {
      userId: input.userId,
      deletedAt: null,

      ...(input.category && {
        category: input.category,
      }),

      ...(input.status && {
        status: input.status,
      }),

      ...(input.search && {
        OR: [
          {
            title: {
              contains: input.search,
              mode: 'insensitive',
            },
          },
          {
            content: {
              contains: input.search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    };

    const [notes, total] = await this.prisma.$transaction([
      this.prisma.note.findMany({
        where,
        orderBy: {
          createdAt: 'desc',
        },
        skip: (page - 1) * limit,
        take: limit,
      }),

      this.prisma.note.count({ where }),
    ]);

    return {
      notes: notes.map(toNoteRecord),
      total,
      page,
      limit,
    };
  }

  async update(
  userId: number,
  noteId: number,
  input: UpdateNoteInput,
): Promise<NoteRecord | null> {
  return this.prisma.$transaction(async (tx) => {
    const data: Prisma.NoteUpdateManyMutationInput = {
      ...(input.title !== undefined && {
        title: input.title,
      }),

      ...(input.content !== undefined && {
        content: input.content,
      }),

      ...(input.contentFormat !== undefined && {
        contentFormat: input.contentFormat,
      }),

      ...(input.category !== undefined && {
        category: input.category,
      }),

      ...(input.status !== undefined && {
        status: input.status,
      }),

      version: {
        increment: 1,
      },

      indexingStatus: 'PENDING',
      indexingError: null,
    };

    const result = await tx.note.updateMany({
      where: {
        noteId,
        userId,
        deletedAt: null,

        ...(input.expectedVersion !== undefined && {
          version: input.expectedVersion,
        }),
      },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    const updatedNote = await tx.note.findFirst({
      where: {
        noteId,
        userId,
        deletedAt: null,
      },
    });

    if (!updatedNote) {
      throw new Error('Updated note could not be found');
    }

    await tx.outboxEvent.create({
      data: {
        eventType: 'NOTE_INDEX_REQUESTED',

        dedupeKey: `note-index-${updatedNote.noteId}-v${updatedNote.version}`,

        payload: {
          noteId: updatedNote.noteId,
          userId: updatedNote.userId,
          expectedVersion: updatedNote.version,
        },
      },
    });

    return toNoteRecord(updatedNote);
  });
}

  async softDelete(
    userId: number,
    noteId: number,
  ): Promise<boolean> {
    const result = await this.prisma.note.updateMany({
      where: {
        noteId,
        userId,
        deletedAt: null,
      },
      data: {
        deletedAt: new Date(),
        version: {
          increment: 1,
        },
      },
    });

    return result.count > 0;
  }
}

export function createNoteRepository(
  prisma: PrismaClient,
): NoteRepository {
  return new PrismaNoteRepository(prisma);
}

/*
 * Keep the Prisma model inside this package.
 * The API receives only the safe NoteRecord.
 */
function toNoteRecord(note: PrismaNote): NoteRecord {
  return {
    id: note.noteId,
    userId: note.userId,
    title: note.title,
    content: note.content,
    contentFormat: note.contentFormat,
    category: note.category,
    summary: note.summary,
    status: note.status,
    version: note.version,
    indexingStatus: note.indexingStatus,
    indexingError: note.indexingError,
    indexedVersion: note.indexedVersion,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    deletedAt: note.deletedAt,
  };
}
