CREATE TYPE "resume_status" AS ENUM ('UPLOADED', 'PARSED', 'FAILED');
CREATE TYPE "interview_status" AS ENUM ('DRAFT', 'READY', 'IN_PROGRESS', 'COMPLETED', 'FAILED');

CREATE TABLE "resume" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "file_name" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL,
  "file_size" INTEGER NOT NULL,
  "text_content" TEXT NOT NULL,
  "parsed_data" JSONB,
  "status" "resume_status" NOT NULL DEFAULT 'UPLOADED',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "resume_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "resume_user_id_created_at_idx" ON "resume"("user_id", "created_at");
CREATE INDEX "resume_status_idx" ON "resume"("status");
ALTER TABLE "resume" ADD CONSTRAINT "resume_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "interview" (
  "id" SERIAL NOT NULL,
  "user_id" INTEGER NOT NULL,
  "resume_id" INTEGER NOT NULL,
  "desired_role" TEXT NOT NULL,
  "experience_level" TEXT NOT NULL,
  "blueprint" JSONB,
  "status" "interview_status" NOT NULL DEFAULT 'DRAFT',
  "started_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "interview_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "interview_user_id_created_at_idx" ON "interview"("user_id", "created_at");
CREATE INDEX "interview_resume_id_idx" ON "interview"("resume_id");
CREATE INDEX "interview_status_idx" ON "interview"("status");
ALTER TABLE "interview" ADD CONSTRAINT "interview_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "interview" ADD CONSTRAINT "interview_resume_id_fkey" FOREIGN KEY ("resume_id") REFERENCES "resume"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "interview_question" (
  "id" SERIAL NOT NULL,
  "interview_id" INTEGER NOT NULL,
  "position" INTEGER NOT NULL,
  "category" TEXT NOT NULL,
  "prompt" TEXT NOT NULL,
  "difficulty" INTEGER NOT NULL DEFAULT 1,
  "objective" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "interview_question_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "interview_question_interview_id_position_key" ON "interview_question"("interview_id", "position");
CREATE INDEX "interview_question_interview_id_idx" ON "interview_question"("interview_id");
ALTER TABLE "interview_question" ADD CONSTRAINT "interview_question_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "candidate_answer" (
  "id" SERIAL NOT NULL,
  "question_id" INTEGER NOT NULL,
  "answer_text" TEXT,
  "transcript" TEXT,
  "score" DOUBLE PRECISION,
  "feedback" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "candidate_answer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "candidate_answer_question_id_key" ON "candidate_answer"("question_id");
ALTER TABLE "candidate_answer" ADD CONSTRAINT "candidate_answer_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "interview_question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "interview_assessment" (
  "id" SERIAL NOT NULL,
  "interview_id" INTEGER NOT NULL,
  "overall_score" DOUBLE PRECISION NOT NULL,
  "technical_score" DOUBLE PRECISION,
  "communication_score" DOUBLE PRECISION,
  "report" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "interview_assessment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "interview_assessment_interview_id_key" ON "interview_assessment"("interview_id");
ALTER TABLE "interview_assessment" ADD CONSTRAINT "interview_assessment_interview_id_fkey" FOREIGN KEY ("interview_id") REFERENCES "interview"("id") ON DELETE CASCADE ON UPDATE CASCADE;
