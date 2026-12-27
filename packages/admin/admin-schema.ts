// CalibQ Phase 13: SaaS Administration
// Subscription-ready admin system with user, org, recruiter, and candidate management

// ============================================================
// Role-Permission System
// ============================================================

// Role definitions with granular permissions
export const ROLE_PERMISSIONS = {
  SUPER_ADMIN: {
    title: "Super Admin",
    permissions: [
      // User management
      "user.view", "user.create", "user.update", "user.delete",
      // Organization management
      "organization.view", "organization.create", "organization.update", "organization.delete",
      "organization.member.manage",
      // Recruiter management
      "recruiter.view", "recruiter.create", "recruiter.update", "recruiter.delete",
      // Candidate management
      "candidate.view", "candidate.create", "candidate.update", "candidate.delete",
      // Interview management
      "interview.view", "interview.create", "interview.update", "interview.delete",
      "interview.review",
      // AI and usage management
      "ai.view", "ai.configure", "ai.subscription.manage",
      // All permissions
      "*",
    ],
  },
  ORGANIZATION_ADMIN: {
    title: "Organization Admin",
    permissions: [
      // User management (own org only)
      "user.view.own", "user.update.own",
      // Organization management
      "organization.view", "organization.settings",
      "organization.member.manage",
      // Recruiter management (own org)
      "recruiter.view.own", "recruiter.create.own", "recruiter.update.own",
      // Candidate management (own org)
      "candidate.view.own", "candidate.create.own", "candidate.update.own",
      // Interview management (own org)
      "interview.view.own", "interview.create.own", "interview.update.own",
      "interview.review.own",
      // AI usage (own org)
      "ai.view.own",
    ],
  },
  RECRUITER: {
    title: "Recruiter",
    permissions: [
      // Candidate viewing
      "candidate.view.own",
      "candidate.view.own.ownOrg",
      // Interview viewing
      "interview.view.own",
      "interview.review.own",
      // Resume viewing
      "resume.view.own",
      // Report viewing
      "report.view.own",
    ],
  },
  CANDIDATE: {
    title: "Candidate",
    permissions: [
      // Self-view
      "profile.view.own",
      "resume.view.own",
      "interview.view.own",
      "report.view.own",
    ],
  },
}

// ============================================================
// User Management Types
// ============================================================

export interface User {
  id: string;
  email: string;
  name: string;
  role: "super-admin" | "org-admin" | "recruiter" | "candidate";
  organizationId?: string;
  status: "active" | "suspended" | "pending";
  createdAt: Date;
  lastLogin?: Date;
  lastInterviewAt?: Date;
  lastLoginIp?: string;
  consent: {
    integrityMonitoring: boolean;
    aiUsage: boolean;
    marketing: boolean;
  };
}

// ============================================================
// Organization Management
// ============================================================

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  plan: "free" | "pro" | "enterprise";
  status: "active" | "suspended" | "paused";
  memberCount: number;
  interviewCount: number;
  aiUsageThisMonth: number;
  aiQuotaThisMonth: number;
  createdAt: Date;
  updatedAt: Date;
  settings: {
    allowSelfRegistration: boolean;
    requireEmailVerification: boolean;
    allowInterviewRecording: boolean;
    defaultInterviewDuration: number; // in minutes
    aiUsageLimitPerMonth: number;
  };
  createdBy: string;
  members: Array<{
    userId: string;
    role: "org-admin" | "recruiter" | "candidate";
    joinedAt: Date;
    status: "active" | "pending";
  }>;
}

// ============================================================
// Recruiter Management
// ============================================================

export interface RecruiterProfile {
  id: string;
  userId: string;
  organizationId: string;
  role: "recruiter" | " senior-recruiter" | "lead-recruiter";
  department?: string;
  phone?: string;
  timezone: string;
  lastLogin?: Date;
  interviewsAssigned: number;
  interviewsCompleted: number;
  averageRating: number;
  createdAt: Date;
  lastActive: Date;
}

// ============================================================
// Candidate Management
// ============================================================

export interface CandidateSummary {
  id: string;
  userId: string;
  organizationId: string;
  role: "candidate";
  status: "active" | "interviewing" | "completed" | "withdrawn";
  interviewCount: number;
  averageScore: number | null;
  lastInterviewAt?: Date;
  skills: string[];
  createdAt: Date;
  lastActive: Date;
  resume?: {
    id: string;
    fileName: string;
    uploadedAt: Date;
    status: "pending" | "processed" | "error";
  };
}

// ============================================================
// Interview Usage Tracking
// ============================================================

export interface InterviewUsage {
  interviewId: string;
  organizationId: string;
  candidateId: string;
  recruiterId: string;
  durationMs: number;
  status: "completed" | "cancelled" | "expired";
  aiUsageTokens: number;
  aiCost: number;
  interviewType: "voice" | "text" | "hybrid";
  completedAt?: Date;
  createdAt: Date;
}

// ============================================================
// AI Usage Tracking
// ============================================================

export interface AiUsageRecord {
  id: string;
  organizationId: string;
  triggeredBy: "interview" | "analysis" | "automation";
  inputTokens: number;
  outputTokens: number;
  estimatedCost: number;
  model: string;
  timestamp: Date;
  purpose: "interview-generation" | "interview-analysis" | "resume-analysis" | "report-generation";
}

// ============================================================
// Interview Credits System
// ============================================================

export interface InterviewCredit {
  id: string;
  organizationId: string;
  type: "subscription" | "add-on" | "bonus";
  amount: number; // number of interviews
  purchasedAt: Date;
  expiresAt?: Date;
  used: number;
  remaining: number;
  status: "active" | "expired" | "suspended";
}

// ============================================================
// Audit Log Entry
// ============================================================

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  action: string;
  actorId: string; // user who performed the action
  targetId: string; // user, organization, interview, etc.
  targetType: "user" | "organization" | "interview" | "resume" | "audit-log";
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  timestamp: Date;
}

// ============================================================
// API Usage Monitoring
// ============================================================

export interface ApiUsageRecord {
  id: string;
  organizationId: string;
  endpoint: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  ipAddress: string;
  userAgent?: string;
  responseTimeMs: number;
  statusCode: number;
  timestamp: Date;
}

// ============================================================
// Error Monitoring
// ============================================================

export interface ErrorLog {
  id: string;
  organizationId: string;
  errorType: string;
  errorMessage: string;
  stackTrace?: string;
  url: string;
  ipAddress: string;
  userAgent?: string;
  timestamp: Date;
  handled: boolean;
  userId?: string;
}

// ============================================================
// Account Suspension
// ============================================================

export interface AccountSuspension {
  id: string;
  organizationId: string;
  reason: string;
  reasonCode: "suspension" | "suspension-extended" | "termination";
  reasonDetail?: string;
  suspendedAt: Date;
  suspendedBy: string;
  expiresAt?: Date;
  restoredAt?: Date;
  reasons: string[];
}

// ============================================================
// Data Retention Management
// ============================================================

export interface DataRetentionPolicy {
  organizationId: string;
  retentionPolicy: "30-days" | "90-days" | "1-year" | "custom";
  retentionExpirationDate?: Date;
  dataTypes: ("interviews" | "resumes" | "audit-logs" | "analytics" | "all")[];
  autoDelete: boolean;
  lastCleanup?: Date;
}

// ============================================================
// Subscription Plans
// ============================================================

export interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  price: number; // per month
  features: string[];
  aiUsageLimit: number; // per month
  interviewQuota: number; // per month
  maxOrganizations: number;
  maxRecruiters: number;
  maxCandidates: number;
  aiUsageIncluded: number; // included AI tokens per month
  aiCostPerToken: number;
  interviewQuotaOverage: number; // cost per interview over quota
  auditLogRetention: "30-days" | "90-days" | "1-year";
  createdAt: Date;
}

// Subscription plans
export const SUBSCRIPTION_PLANS = {
  FREE: {
    id: "free",
    name: "Free",
    description: "Free trial plan",
    price: 0,
    features: [
      "Up to 3 interviews per month",
      "Basic interview analytics",
      "Standard interview templates",
      "Email support",
    ],
    aiUsageLimit: 1000,
    interviewQuota: 3,
    maxOrganizations: 1,
    maxRecruiters: 1,
    maxCandidates: 10,
    aiUsageIncluded: 500,
    aiCostPerToken: 0.01,
    interviewQuotaOverage: 0.10,
    auditLogRetention: "30-days",
  },
  PRO: {
    id: "pro",
    name: "Pro",
    description: "Professional plan for growing teams",
    price: 49,
    features: [
      "Unlimited interviews per month",
      "Advanced analytics dashboard",
      "Custom interview templates",
      "Priority email support",
      "AI-powered assessment",
      "Interview analytics",
    ],
    aiUsageLimit: 10000,
    interviewQuota: -1, // unlimited
    maxOrganizations: 5,
    maxRecruiters: 5,
    maxCandidates: 100,
    aiUsageIncluded: 5000,
    aiCostPerToken: 0.008,
    interviewQuotaOverage: 0.08,
    auditLogRetention: "90-days",
  },
  ENTERPRISE: {
    id: "enterprise",
    name: "Enterprise",
    description: "Custom enterprise plan",
    price: 0, // custom pricing
    features: [
      "Unlimited everything",
      "Custom AI models",
      "Dedicated account manager",
      "SSO integration",
      "Advanced analytics",
      "Export APIs",
      "Custom compliance",
    ],
    aiUsageLimit: -1, // unlimited
    interviewQuota: -1, // unlimited
    maxOrganizations: -1, // unlimited
    maxRecruiters: -1, // unlimited
    maxCandidates: -1, // unlimited
    aiUsageIncluded: -1, // unlimited
    aiCostPerToken: 0.005,
    interviewQuotaOverage: 0.00,
    auditLogRetention: "1-year",
  },
] as const;

// ============================================================
// Usage Quota Tracking
// ============================================================

export interface UsageQuota {
  organizationId: string;
  interviewsThisMonth: number;
  aiTokensThisMonth: number;
  aiQuotaThisMonth: number;
  interviewsLastMonth: number;
  aiTokensLastMonth: number;
  lastResetDate: Date;
}

// ============================================================
// Authorization Middleware (Conceptual)
//
// The following are conceptual expressions of how authorization
// would be implemented in the CalibQ backend:

// const authorize = (requiredPermissions: string[]) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       const user = await jwtVerify(req.cookies.token, process.env.JWT_SECRET!);
//
//       // Check if user has required permissions
//       const userRole = user.role;
//       const rolePermissions = ROLE_PERMISSIONS[userRole as keyof typeof ROLE_PERMISSIONS];
//
//       if (!rolePermissions) {
//         return res.status(403).json({ message: "Invalid role" });
//       }
//
//       // Check if user has all required permissions
//       const hasAllPermissions = requiredPermissions.every(perm =>
//         rolePermissions.permissions.includes(perm) || perm === "*"
//       );
//
//       if (!hasAllPermissions) {
//         return res.status(403).json({ message: "Insufficient permissions" });
//       }
//
//       req.user = user;
//       next();
//     } catch (error) {
//       res.status(401).json({ message: "Invalid token" });
//     }
//   };
// }

// ============================================================
// Organization Data Isolation
//
// The following ensures organization data isolation:
//
// 1. All database queries filter by organizationId
// 2. Row-level security policies in PostgreSQL
// 3. API endpoints filter by organizationId from authenticated user
// 4. Audit logs track organizationId for all actions
// 5. Usage accounting tracks per-organization metrics
// 6. Subscription plans limit organizations per user

// ============================================================
// Export Types and Constants
// ============================================================

export type {
  ROLE_PERMISSIONS,
  User,
  Organization,
  RecruiterProfile,
  CandidateSummary,
  InterviewUsage,
  AiUsageRecord,
  InterviewCredit,
  AuditLogEntry,
  ApiUsageRecord,
  ErrorLog,
  AccountSuspension,
  DataRetentionPolicy,
  SubscriptionPlan,
};

export {
  ROLE_PERMISSIONS,
  SUBSCRIPTION_PLANS,
};