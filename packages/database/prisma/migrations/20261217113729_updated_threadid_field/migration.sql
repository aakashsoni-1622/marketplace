/*
  Warnings:

  - A unique constraint covering the columns `[thread_id]` on the table `conversations` will be added. If there are existing duplicate values, this will fail.
  - The required column `thread_id` was added to the `conversations` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.

*/
-- DropIndex
DROP INDEX "agent_runs_thread_id_key";

-- AlterTable
ALTER TABLE "conversations" ADD COLUMN     "thread_id" UUID NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "conversations_thread_id_key" ON "conversations"("thread_id");
