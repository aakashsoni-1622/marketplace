-- CreateEnum
CREATE TYPE "AssistantRequestStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "assistant_requests" (
    "assistant_request_id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "idempotency_key" VARCHAR(255) NOT NULL,
    "request_hash" VARCHAR(64) NOT NULL,
    "status" "AssistantRequestStatus" NOT NULL DEFAULT 'PROCESSING',
    "response" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "assistant_requests_pkey" PRIMARY KEY ("assistant_request_id")
);

-- CreateIndex
CREATE INDEX "assistant_requests_user_id_status_idx" ON "assistant_requests"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "assistant_requests_user_id_idempotency_key_key" ON "assistant_requests"("user_id", "idempotency_key");

-- AddForeignKey
ALTER TABLE "assistant_requests" ADD CONSTRAINT "assistant_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
