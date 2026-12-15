CREATE EXTENSION IF NOT EXISTS vector;
/*
  Warnings:

  - A unique constraint covering the columns `[note_id,user_id]` on the table `notes` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateTable
CREATE TABLE "note_chunks" (
    "chunk_id" SERIAL NOT NULL,
    "note_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "embedding" vector(1536) NOT NULL,
    "token_count" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "note_chunks_pkey" PRIMARY KEY ("chunk_id")
);

-- CreateIndex
CREATE INDEX "note_chunks_user_id_note_id_idx" ON "note_chunks"("user_id", "note_id");

-- CreateIndex
CREATE UNIQUE INDEX "note_chunks_note_id_chunk_index_key" ON "note_chunks"("note_id", "chunk_index");

-- CreateIndex
CREATE UNIQUE INDEX "notes_note_id_user_id_key" ON "notes"("note_id", "user_id");

-- AddForeignKey
ALTER TABLE "note_chunks" ADD CONSTRAINT "note_chunks_note_id_user_id_fkey" FOREIGN KEY ("note_id", "user_id") REFERENCES "notes"("note_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "note_chunks_embedding_hnsw_idx"
ON "note_chunks"
USING hnsw ("embedding" vector_cosine_ops);
