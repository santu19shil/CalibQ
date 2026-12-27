export type UserRole = "candidate" | "recruiter" | "admin";
export type InterviewStatus = "pending" | "in-progress" | "completed" | "paused";
export type DifficultyLevel = 1.0 | 1.5 | 2.0 | 2.5 | 3.0 | 3.5 | 4.0 | 4.5 | 5.0;

export interface User {
  id: number;
  email: string;
  password?: string;
  name?: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface Resume {
  id: number;
  userId: number;
  filePath: string;
  originalName: string;
  parsedData?: any;
  createdAt: Date;
}

export interface Interview {
  id: number;
  candidateId: number;
  desiredRole: string;
  status: InterviewStatus;
  difficulty: DifficultyLevel;
  maxDuration?: number;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
}

export interface InterviewQuestion {
  id: number;
  interviewId: number;
  type: "technical" | "non-technical" | "coding" | "sql" | "system-design" | "debugging";
  content: string;
  orderIndex: number;
  difficulty: DifficultyLevel;
  metadata?: any;
}

export interface CandidateAnswer {
  id: number;
  interviewId: number;
  questionId: number;
  answerText?: string;
  code?: string;
  language?: string;
  score?: number;
  feedback?: string;
  startedAt?: Date;
  completedAt?: Date;
}