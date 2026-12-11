
import type {
  Prisma,
  PrismaClient,
  Task as PrismaTask,
  TaskStatus,
  TaskPriority,
} from '../generated/prisma/client.js';

export interface TaskRecord {
  id: number;
  userId: number;
  noteId: number | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: Date | null;
  completedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface CreateTaskInput {
  userId: number;
  noteId?: number | null;
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  dueAt?: Date | null;
}

export interface UpdateTaskInput {
  noteId?: number | null;
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueAt?: Date | null;
  expectedVersion?: number;
}

export interface ListTasksInput {
  userId: number;
  page: number;
  limit: number;
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  noteId?: number;
}

export interface TaskListResult {
  tasks: TaskRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface TaskRepository {
  create(input: CreateTaskInput): Promise<TaskRecord>;

  findById(
    userId: number,
    taskId: number,
  ): Promise<TaskRecord | null>;

  list(input: ListTasksInput): Promise<TaskListResult>;

  update(
    userId: number,
    taskId: number,
    input: UpdateTaskInput,
  ): Promise<TaskRecord | null>;

  softDelete(
    userId: number,
    taskId: number,
  ): Promise<boolean>;
}

class PrismaTaskRepository implements TaskRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(input: CreateTaskInput): Promise<TaskRecord> {
    const task = await this.prisma.task.create({
      data: {
        userId: input.userId,
        noteId: input.noteId ?? null,
        title: input.title,
        description: input.description ?? null,
        priority: input.priority ?? 'MEDIUM',
        dueAt: input.dueAt ?? null,
      },
    });

    return toTaskRecord(task);
  }

  async findById(
    userId: number,
    taskId: number,
  ): Promise<TaskRecord | null> {
    const task = await this.prisma.task.findFirst({
      where: {
        taskId,
        userId,
        deletedAt: null,
      },
    });

    return task ? toTaskRecord(task) : null;
  }

  async list(input: ListTasksInput): Promise<TaskListResult> {
    const where: Prisma.TaskWhereInput = {
      userId: input.userId,
      deletedAt: null,

      ...(input.status && {
        status: input.status,
      }),

      ...(input.priority && {
        priority: input.priority,
      }),

      ...(input.noteId !== undefined && {
        noteId: input.noteId,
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

    const [tasks, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        orderBy: [
          {
            createdAt: 'desc',
          },
        ],
        skip: (input.page - 1) * input.limit,
        take: input.limit,
      }),

      this.prisma.task.count({ where }),
    ]);

    return {
      tasks: tasks.map(toTaskRecord),
      total,
      page: input.page,
      limit: input.limit,
    };
  }

  async update(
    userId: number,
    taskId: number,
    input: UpdateTaskInput,
  ): Promise<TaskRecord | null> {
    const { expectedVersion, ...changes } = input;

    const data: Prisma.TaskUpdateManyMutationInput = {
      ...(changes.noteId !== undefined && {
        noteId: changes.noteId,
      }),

      ...(changes.title !== undefined && {
        title: changes.title,
      }),

      ...(changes.description !== undefined && {
        description: changes.description,
      }),

      ...(changes.priority !== undefined && {
        priority: changes.priority,
      }),

      ...(changes.dueAt !== undefined && {
        dueAt: changes.dueAt,
      }),

      ...(changes.status !== undefined && {
        status: changes.status,

        completedAt:
          changes.status === 'COMPLETED'
            ? new Date()
            : null,
      }),

      version: {
        increment: 1,
      },
    };

    const result = await this.prisma.task.updateMany({
      where: {
        taskId,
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

    return this.findById(userId, taskId);
  }

  async softDelete(
    userId: number,
    taskId: number,
  ): Promise<boolean> {
    const result = await this.prisma.task.updateMany({
      where: {
        taskId,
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

export function createTaskRepository(
  prisma: PrismaClient,
): TaskRepository {
  return new PrismaTaskRepository(prisma);
}

/*
 * Keep the Prisma model inside this package.
 * The API gets only a safe TaskRecord.
 */
function toTaskRecord(task: PrismaTask): TaskRecord {
  return {
    id: task.taskId,
    userId: task.userId,
    noteId: task.noteId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueAt: task.dueAt,
    completedAt: task.completedAt,
    version: task.version,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
    deletedAt: task.deletedAt,
  };
}
