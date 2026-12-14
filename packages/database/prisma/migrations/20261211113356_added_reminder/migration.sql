-- CreateEnum
CREATE TYPE "ReminderMode" AS ENUM ('ONCE', 'RECURRING');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReminderOccurrenceStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'SKIPPED');

-- CreateTable
CREATE TABLE "reminders" (
    "reminder_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "note_id" INTEGER,
    "task_id" INTEGER,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "mode" "ReminderMode" NOT NULL DEFAULT 'ONCE',
    "status" "ReminderStatus" NOT NULL DEFAULT 'ACTIVE',
    "scheduled_at" TIMESTAMPTZ(6),
    "recurrence_rule" VARCHAR(255),
    "timezone" VARCHAR(100) NOT NULL DEFAULT 'UTC',
    "next_occurrence_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "reminders_pkey" PRIMARY KEY ("reminder_id")
);

-- CreateTable
CREATE TABLE "reminder_occurrences" (
    "occurrence_id" SERIAL NOT NULL,
    "reminder_id" INTEGER NOT NULL,
    "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "ReminderOccurrenceStatus" NOT NULL DEFAULT 'PENDING',
    "sent_at" TIMESTAMPTZ(6),
    "error_message" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reminder_occurrences_pkey" PRIMARY KEY ("occurrence_id")
);

-- CreateIndex
CREATE INDEX "reminders_user_id_status_next_occurrence_at_idx" ON "reminders"("user_id", "status", "next_occurrence_at");

-- CreateIndex
CREATE INDEX "reminders_user_id_created_at_idx" ON "reminders"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "reminders_note_id_idx" ON "reminders"("note_id");

-- CreateIndex
CREATE INDEX "reminders_task_id_idx" ON "reminders"("task_id");

-- CreateIndex
CREATE INDEX "reminder_occurrences_status_scheduled_at_idx" ON "reminder_occurrences"("status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "reminder_occurrences_reminder_id_scheduled_at_key" ON "reminder_occurrences"("reminder_id", "scheduled_at");

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_note_id_fkey" FOREIGN KEY ("note_id") REFERENCES "notes"("note_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminders" ADD CONSTRAINT "reminders_task_id_fkey" FOREIGN KEY ("task_id") REFERENCES "tasks"("task_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reminder_occurrences" ADD CONSTRAINT "reminder_occurrences_reminder_id_fkey" FOREIGN KEY ("reminder_id") REFERENCES "reminders"("reminder_id") ON DELETE CASCADE ON UPDATE CASCADE;
