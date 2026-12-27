-- CalibQ Phase 2 Database Migration Script
-- PostgreSQL 18 compatible
-- Run: psql -U postgres -d calibq -f phase2-migration.sql

-- ============================================================
-- Enable extensions
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- Enum Types
-- ============================================================

CREATE TYPE role_enum AS ENUM ('SUPER_ADMIN', 'ORGANIZATION_ADMIN', 'RECRUITER', 'CANDIDATE');
CREATE TYPE permission_enum AS ENUM (
  'ORG_MEMBERS_READ', 'ORG_MEMBERS_WRITE',
  'ORG_SETTINGS_READ', 'ORG_SETTINGS_WRITE',
  'INTERVIEW_CREATE', 'INTERVIEW_READ', 'INTERVIEW_UPDATE', 'INTERVIEW_DELETE',
  'CANDIDATE_PROFILE_READ', 'CANDIDATE_PROFILE_WRITE',
  'RECRUITER_PROFILE_READ', 'RECRUITER_PROFILE_WRITE',
  'RESUME_READ', 'RESUME_WRITE',
  'JOB_ROLE_READ', 'JOB_ROLE_WRITE',
  'AUDIT_LOG_READ'
);
CREATE TYPE interview_status_enum AS ENUM ('pending', 'in-progress', 'completed', 'paused');
CREATE TYPE user_status_enum AS ENUM ('active', 'suspended', 'deleted');

-- ============================================================
-- Core Tables
-- ============================================================

-- Users table (extended for all roles)
CREATE TABLE "User" (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255),
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL, -- always bcrypt hash, never plain-text
  role role_enum NOT NULL DEFAULT 'CANDIDATE',
  status user_status_enum NOT NULL DEFAULT 'active',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Organizations table
CREATE TABLE organization (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  slug VARCHAR(255) UNIQUE NOT NULL,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Organization Memberships
CREATE TABLE membership (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  organization_id INTEGER NOT NULL,
  role role_enum NOT NULL, -- within organization context
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  status user_status_enum NOT NULL DEFAULT 'active',
  CONSTRAINT unique_user_org UNIQUE (user_id, organization_id)
);

-- Add foreign keys for membership
ALTER TABLE membership ADD CONSTRAINT fk_membership_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE CASCADE;
ALTER TABLE membership ADD CONSTRAINT fk_membership_org FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE CASCADE;

-- ============================================================
-- Authentication & Session Tables
-- ============================================================

-- Refresh tokens (never exposed to frontend JS; only used by API)
-- Stored as hashed tokens in DB for single-use rotation
CREATE TABLE refresh_token (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  organization_id INTEGER, -- NULL for global tokens
  token_hash VARCHAR(255) NOT NULL, -- bcrypt hash of the JWT refresh token
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  revoked_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  ip_address VARCHAR(45), -- for fraud detection
  user_agent TEXT,
  CONSTRAINT fk_refresh_token_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE CASCADE,
  CONSTRAINT fk_refresh_token_org FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE SET NULL
);

-- Create index for refresh token lookup by hash (for revocation checks)
-- In production, also use Redis for O(1) revocation checks
CREATE INDEX idx_refresh_token_hash ON refresh_token(token_hash);
CREATE INDEX idx_refresh_token_user ON refresh_token(user_id);
CREATE INDEX idx_refresh_token_expires ON refresh_token(expires_at);

-- Audit log (system events + user actions)
CREATE TABLE audit_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER, -- NULL for system events
  organization_id INTEGER, -- NULL for system events
  action VARCHAR(100) NOT NULL, -- e.g., 'USER_LOGIN', 'USER_LOGOUT', 'PASSWORD_RESET', 'ORG_JOIN'
  resource_type VARCHAR(50), -- e.g., 'USER', 'ORGANIZATION', 'INTERVIEW'
  resource_id VARCHAR(255), -- e.g., 'user_123', 'org_456'
  details JSONB, -- additional context
  occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  ip_address VARCHAR(45),
  user_agent TEXT,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE SET NULL,
  CONSTRAINT fk_audit_org FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE SET NULL
);

-- Create indexes for audit log queries
CREATE INDEX idx_audit_user ON audit_log(user_id, occurred_at);
CREATE INDEX idx_audit_org ON audit_log(organization_id, occurred_at);
CREATE INDEX idx_audit_action ON audit_log(action);

-- ============================================================
-- Profile Tables
-- ============================================================

-- Candidate profile (extended resume/metadata)
CREATE TABLE candidate_profile (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL,
  bio TEXT,
  skills JSONB, -- array of {name, level} objects
  phone VARCHAR(50),
  location VARCHAR(255),
  website VARCHAR(500),
  linkedin_url VARCHAR(500),
  github_url VARCHAR(500),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_candidate_profile_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE CASCADE
);

-- Recruiter profile
CREATE TABLE recruiter_profile (
  id SERIAL PRIMARY KEY,
  user_id INTEGER UNIQUE NOT NULL,
  company_name VARCHAR(255),
  job_title VARCHAR(100),
  department VARCHAR(100),
  phone VARCHAR(50),
  location VARCHAR(255),
  website VARCHAR(500),
  linkedin_url VARCHAR(500),
  founded_year INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_recruiter_profile_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE CASCADE
);

-- ============================================================
-- Job Role Table
-- ============================================================

CREATE TABLE job_role (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  description TEXT,
  level VARCHAR(50), -- e.g., 'entry', 'mid', 'senior', 'lead', 'director'
  category VARCHAR(100), -- e.g., 'engineering', 'product', 'design', 'sales'
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Index for job role queries
CREATE INDEX idx_job_role_slug ON job_role(slug);
CREATE INDEX idx_job_role_active ON job_role(is_active);

-- ============================================================
-- Interview Sessions (extended with organization support)
-- ============================================================

CREATE TABLE interview (
  id SERIAL PRIMARY KEY,
  candidate_id INTEGER, -- may be NULL for system-generated interviews
  organization_id INTEGER, -- NULL for global/inter-organization interviews
  desired_role VARCHAR(255),
  status interview_status_enum NOT NULL DEFAULT 'pending',
  difficulty FLOAT NOT NULL DEFAULT 1.0, -- 1.0 to 5.0
  max_duration INTEGER, -- in minutes
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  candidate_user_id INTEGER, -- denormalized reference to User
  CONSTRAINT fk_interview_user FOREIGN KEY (candidate_user_id) REFERENCES "User"(id) ON DELETE SET NULL,
  CONSTRAINT fk_interview_org FOREIGN KEY (organization_id) REFERENCES organization(id) ON DELETE SET NULL
);

-- Index for interview queries
CREATE INDEX idx_interview_org ON interview(organization_id);
CREATE INDEX idx_interview_candidate ON interview(candidate_id);
CREATE INDEX idx_interview_status ON interview(status);

-- ============================================================
-- Password Reset Tokens (single-use, short-lived)
-- ============================================================

CREATE TABLE password_reset_token (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL,
  token_hash VARCHAR(255) NOT NULL, -- bcrypt hash of the reset token string
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_password_reset_user FOREIGN KEY (user_id) REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX idx_password_reset_token_hash ON password_reset_token(token_hash);
CREATE INDEX idx_password_reset_token_user ON password_reset_token(user_id);
CREATE INDEX idx_password_reset_token_expires ON password_reset_token(expires_at);

-- ============================================================
-- Existing Models (extended, kept for compatibility)
-- ============================================================

-- Interview Questions (kept for compatibility)
CREATE TABLE interview_question (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER,
  type VARCHAR(50) NOT NULL, -- technical, non-technical, coding, sql, system-design, debugging
  content TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  difficulty FLOAT NOT NULL DEFAULT 1.0,
  metadata JSONB, -- question-specific data
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_interview_question FOREIGN KEY (interview_id) REFERENCES interview(id) ON DELETE CASCADE
);

CREATE INDEX idx_interview_question_interview ON interview_question(interview_id);

-- Question Options
CREATE TABLE question_option (
  id SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL,
  text TEXT NOT NULL,
  is_correct BOOLEAN,
  order_index INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT fk_question_option FOREIGN KEY (question_id) REFERENCES interview_question(id) ON DELETE CASCADE
);

CREATE INDEX idx_question_option_question ON question_option(question_id);

-- Candidate Answers
CREATE TABLE candidate_answer (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  answer_text TEXT,
  code TEXT, -- for coding challenges
  language VARCHAR(50), -- e.g., 'javascript', 'python', 'sql'
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  score FLOAT, -- auto-scored or manual
  feedback TEXT,
  CONSTRAINT fk_candidate_answer_interview FOREIGN KEY (interview_id) REFERENCES interview(id) ON DELETE CASCADE,
  CONSTRAINT fk_candidate_answer_question FOREIGN KEY (question_id) REFERENCES interview_question(id) ON DELETE CASCADE
);

CREATE INDEX idx_candidate_answer_interview ON candidate_answer(interview_id);
CREATE INDEX idx_candidate_answer_question ON candidate_answer(question_id);

-- Assessment Criteria
CREATE TABLE assessment_criteria (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  weight FLOAT NOT NULL DEFAULT 1.0, -- weight in final assessment (0.0 to 1.0)
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Assessments
CREATE TABLE assessment (
  id SERIAL PRIMARY KEY,
  interview_id INTEGER UNIQUE NOT NULL,
  candidate_id INTEGER NOT NULL,
  overall_score FLOAT,
  criteria_scores JSONB, -- scores per criteria
  status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, completed
  generated_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT fk_assessment_interview FOREIGN KEY (interview_id) REFERENCES interview(id) ON DELETE CASCADE,
  CONSTRAINT fk_assessment_user FOREIGN KEY (candidate_id) REFERENCES "User"(id) ON DELETE CASCADE
);

CREATE INDEX idx_assessment_interview ON assessment(interview_id);
CREATE INDEX idx_assessment_user ON assessment(candidate_id);

-- Saved Claims
CREATE TABLE saved_claim (
  id SERIAL PRIMARY KEY,
  resume_id INTEGER,
  claim_text TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_level VARCHAR(50) NOT NULL DEFAULT 'none', -- none, weak, moderate, strong
  verification_method VARCHAR(100), -- e.g., 'code-execution', 'portfolio', 'reference'
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  CONSTRAINT fk_saved_claim_resume FOREIGN KEY (resume_id) REFERENCES candidate_profile(id) ON DELETE SET NULL
);

-- ============================================================
-- Row-Level Security Policies (commented for manual setup)
-- ============================================================

/*
-- Example RLS policy: Prevent cross-organization data access
ALTER TABLE candidate_profile ENABLE ROW LEVEL SECURITY;
CREATE POLICy "Users can only access their own profile" ON candidate_profile
  USING (user_id = current_setting('app.current_user_id')::integer);
-- Similarly for other tables...

-- Example: Organization-level access policies
ALTER TABLE interview ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can only access interviews in their organization" ON interview
  USING (organization_id = current_setting('app.current_org_id')::integer OR organization_id IS NULL);
*/

-- ============================================================
-- Default Data Seeding (optional)
-- ============================================================

-- Insert default SUPER_ADMIN user (password: 'Admin123!' — hash generated by bcrypt)
-- NOTE: In production, generate the hash separately and insert it.
INSERT INTO "User" (name, email, password, role, status, email_verified)
VAL (
  'Super Admin',
  'superadmin@calibq.com',
  '\$2b\$12\$KSiQxWV8Pi7MDqeW3Q1Y1uetWgv1Y5Ry1cTq.8x/A.U1uS.AFu6WC', -- bcrypt('Admin123!')
  'SUPER_ADMIN',
  'active',
  TRUE
);

-- Insert default organizations
INSERT INTO organization (name, description, slug)
VALUES ('CalibQ HQ', 'Primary organization', 'calibq-hq');

-- Insert SUPER_ADMIN as member of own organization
INSERT INTO membership (user_id, organization_id, role)
VALUES (1, 1, 'SUPER_ADMIN');

-- ============================================================
-- Migration Verification
-- ============================================================

-- Check all tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- Check enum types exist
SELECT typname FROM pg_type WHERE typname IN (
  'role_enum', 'permission_enum', 'interview_status_enum', 'user_status_enum'
);

-- Verify SUPER_ADMIN user exists
SELECT id, email, role, status FROM "User" WHERE role = 'SUPER_ADMIN';