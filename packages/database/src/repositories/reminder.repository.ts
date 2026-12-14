
import {
  Prisma,
  PrismaClient,
  Reminder as PrismaReminder,
  ReminderMode,
  ReminderStatus,
} from '../generated/prisma/client.js';

export interface ReminderRecord {
  id: number;
  userId: number;
  noteId: number | null;
  taskId: number | null;
  title: string;
  description: string | null;
  mode: ReminderMode;
  status: ReminderStatus;
  scheduledAt: Date | null;
  recurrenceRule: string | null;
  timezone: string;
  nextOccurrenceAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface CreateReminderInput {
  userId: number;
  noteId?: number | null;
  taskId?: number | null;
  title: string;
  description?: string | null;
  mode: ReminderMode;
  scheduledAt?: Date | null;
  recurrenceRule?: string | null;
  timezone: string;
  nextOccurrenceAt?: Date | null;
}

export interface UpdateReminderInput {
  noteId?: number | null;
  taskId?: number | null;
  title?: string;
  description?: string | null;
  mode?: ReminderMode;
  status?: ReminderStatus;
  scheduledAt?: Date | null;
  recurrenceRule?: string | null;
  timezone?: string;
  nextOccurrenceAt?: Date | null;
  expectedVersion?: number;
}

export interface ListRemindersInput {
  userId: number;
  page: number;
  limit: number;
  search?: string;
  status?: ReminderStatus;
  mode?: ReminderMode;
  noteId?: number;
  taskId?: number;
}

export interface ReminderListResult {
  reminders: ReminderRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ReminderRepository {
  create(input: CreateReminderInput): Promise<ReminderRecord>;

  findById(
    userId: number,
    reminderId: number,
  ): Promise<ReminderRecord | null>;

  list(input: ListRemindersInput): Promise<ReminderListResult>;

  update(
    userId: number,
    reminderId: number,
    input: UpdateReminderInput,
  ): Promise<ReminderRecord | null>;

  softDelete(
    userId: number,
    reminderId: number,
  ): Promise<boolean>;
}

class PrismaReminderRepository implements ReminderRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateReminderInput): Promise<ReminderRecord> {
    const reminder = await this.prisma.reminder.create({
      data: {
        userId: input.userId,
        noteId: input.noteId ?? null,
        taskId: input.taskId ?? null,
        title: input.title,
        description: input.description ?? null,
        mode: input.mode,
        status: ReminderStatus.ACTIVE,
        scheduledAt: input.scheduledAt ?? null,
        recurrenceRule: input.recurrenceRule ?? null,
        timezone: input.timezone,
        nextOccurrenceAt: input.nextOccurrenceAt ?? null,
      },
    });

    return this.toReminderRecord(reminder);
  }

  async findById(
    userId: number,
    reminderId: number,
  ): Promise<ReminderRecord | null> {
    const reminder = await this.prisma.reminder.findFirst({
      where: {
        reminderId,
        userId,
        deletedAt: null,
      },
    });

    return reminder ? this.toReminderRecord(reminder) : null;
  }

  async list(
    input: ListRemindersInput,
  ): Promise<ReminderListResult> {
    const skip = (input.page - 1) * input.limit;

    const where: Prisma.ReminderWhereInput = {
      userId: input.userId,
      deletedAt: null,

      ...(input.status && {
        status: input.status,
      }),

      ...(input.mode && {
        mode: input.mode,
      }),

      ...(input.noteId !== undefined && {
        noteId: input.noteId,
      }),

      ...(input.taskId !== undefined && {
        taskId: input.taskId,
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
            description: {
              contains: input.search,
              mode: 'insensitive',
            },
          },
        ],
      }),
    };

    const [reminders, total] = await this.prisma.$transaction([
      this.prisma.reminder.findMany({
        where,
        orderBy: [
          {
            nextOccurrenceAt: {
              sort: 'asc',
              nulls: 'last',
            },
          },
          {
            createdAt: 'desc',
          },
        ],
        skip,
        take: input.limit,
      }),

      this.prisma.reminder.count({
        where,
      }),
    ]);

    return {
      reminders: reminders.map((reminder: PrismaReminder) =>
        this.toReminderRecord(reminder),
      ),
      total,
      page: input.page,
      limit: input.limit,
      totalPages: Math.ceil(total / input.limit),
    };
  }

  async update(
    userId: number,
    reminderId: number,
    input: UpdateReminderInput,
  ): Promise<ReminderRecord | null> {
    const { expectedVersion, ...changes } = input;

    const data: Prisma.ReminderUpdateManyMutationInput = {
      ...changes,
      version: {
        increment: 1,
      },
    };

    const result = await this.prisma.reminder.updateMany({
      where: {
        reminderId,
        userId,
        deletedAt: null,
        ...(expectedVersion !== undefined && {
          version: expectedVersion,
        }),
      },
      data,
    });

    if (result.count === 0) {
      return null;
    }

    return this.findById(userId, reminderId);
  }

  async softDelete(
    userId: number,
    reminderId: number,
  ): Promise<boolean> {
    const result = await this.prisma.reminder.updateMany({
      where: {
        reminderId,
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

  private toReminderRecord(
    reminder: PrismaReminder,
  ): ReminderRecord {
    return {
      id: reminder.reminderId,
      userId: reminder.userId,
      noteId: reminder.noteId,
      taskId: reminder.taskId,
      title: reminder.title,
      description: reminder.description,
      mode: reminder.mode,
      status: reminder.status,
      scheduledAt: reminder.scheduledAt,
      recurrenceRule: reminder.recurrenceRule,
      timezone: reminder.timezone,
      nextOccurrenceAt: reminder.nextOccurrenceAt,
      version: reminder.version,
      createdAt: reminder.createdAt,
      updatedAt: reminder.updatedAt,
      deletedAt: reminder.deletedAt,
    };
  }
}

export const createReminderRepository = (
  prisma: PrismaClient,
): ReminderRepository => {
  return new PrismaReminderRepository(prisma);
};
