// CalibQ Interview Integrity Monitoring - Phase 11
// Privacy-conscious interview integrity monitoring system

// ============================================================
// Integrity Event Types
// ============================================================

export enum IntegrityEventType {
  CAMERA_DISCONNECTED = "camera_disconnected",
  MICROPHONE_DISCONNECTED = "microphone_disconnected",
  TAB_VISIBILITY_CHANGE = "tab_visibility_change",
  FULLSCREEN_EXIT = "fullscreen_exit",
  SCREENSHARE_INTERRUPTION = "screenshare_interruption",
  CLIPBOARD_ACTIVITY = "clipboard_activity",
  SESSION_INTERRUPTION = "session_interruption",
  SESSION_RECONNECT = "session_reconnect",
  NETWORK_QUALITY_CHANGE = "network_quality_change",
  WINDOW_BLUR = "window_blur",
  WINDOW_FOCUS = "window_focus",
}

// ============================================================
// Integrity Event Interface
// ============================================================

export interface IntegrityEvent {
  id: string;
  type: IntegrityEventType;
  timestamp: Date;
  sessionId: string;
  userId: string;
  metadata?: Record<string, any>;
  // For technical events
  technicalContext?: {
    errorMessage?: string;
    errorName?: string;
    browserAgent?: string;
    platform?: string;
  };
  // For suspicious events
  suspiciousContext?: {
    severity: "low" | "medium" | "high";
    description?: string;
    requiresReview: boolean;
  };
}

// ============================================================
// Integrity Event Store
// ============================================================

// In production, this would be stored in a database with proper indexing
// For this prototype, we use an in-memory store with persistent potential
const integrityEventStore: IntegrityEvent[] = [];

export function recordIntegrityEvent(event: Omit<IntegrityEvent, "id" | "timestamp">): IntegrityEvent {
  const event: IntegrityEvent = {
    id: crypto.randomUUID(),
    timestamp: new Date(),
    ...event,
  };

  integrityEventStore.push(event);
  return event;
}

// Get events for a session, filtered by type and severity
export function getIntegrityEvents(
  sessionId: string,
  options: {
    types?: IntegrityEventType[];
    severity?: "low" | "medium" | "high";
    startTime?: Date;
    endTime?: Date;
    limit?: number;
  } = {}
): IntegrityEvent[] {
  let results = integrityEventStore.filter(
    (event) => event.sessionId === sessionId
  );

  // Filter by types
  if (options.types) {
    results = results.filter((event) => options.types.includes(event.type));
  }

  // Filter by severity
  if (options.severity) {
    results = results.filter(
      (event) => event.suspiciousContext?.severity === options.severity
    );
  }

  // Filter by time range
  if (options.startTime) {
    results = results.filter((event) => event.timestamp >= options.startTime);
  }
  if (options.endTime) {
    results = results.filter((event) => event.timestamp <= options.endTime);
  }

  // Sort by timestamp descending
  results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  // Apply limit
  if (options.limit) {
    results = results.slice(0, options.limit);
  }

  return results;
}

// Clear all events (for deletion policy)
export function clearIntegrityEvents(): void {
  integrityEventStore.length = 0;
}

// Get events by severity for a session
export function getEventsBySeverity(
  sessionId: string,
  severity: "low" | "medium" | "high"
): IntegrityEvent[] {
  return getIntegrityEvents(sessionId, { severity });
}

// ============================================================
// Consent and Disclosure Management
// ============================================================

export interface IntegrityConsent {
  userId: string;
  sessionId: string;
  consentGiven: boolean;
  consentGivenAt: Date;
  consentTypes: IntegrityEventType[];
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

const consentStore: IntegrityConsent[] = [];

export function recordConsent(consent: Omit<IntegrityConsent, "consentGivenAt" | "expiresAt">): IntegrityConsent {
  const now = new Date();
  const consent: IntegrityConsent = {
    ...consent,
    consentGivenAt: now,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  };

  consentStore.push(consent);
  return consent;
}

function hasValidConsent(sessionId: string, eventType: IntegrityEventType): boolean {
  const consent = consentStore.find(
    (c) => c.sessionId === sessionId && c.consentGiven
  );

  if (!consent) return false;

  // Check if consent covers this event type
  return consent.consentTypes.includes(eventType);
}

// ============================================================
// Integrity Timeline Component
// ============================================================

// This component would be used by authorized reviewers to view the integrity timeline
// It's designed for authorized recruiter/admin view only

export interface IntegrityTimelineEvent {
  id: string;
  type: IntegrityEventType;
  timestamp: Date;
  technicalContext?: {
    errorMessage?: string;
  };
  suspiciousContext?: {
    severity: "low" | "medium" | "high";
    description: string;
  };
}

// ============================================================
// Test Utilities for Integrity Monitoring
// ============================================================

// Test: Verify event ordering is preserved
function testEventOrdering(events: IntegrityEvent[]): boolean {
  const timestamps = events.map((event) => event.timestamp.getTime());
  const sortedTimestamps = [...timestamps].sort((a, b) => a - b);

  // Check if original order matches sorted order
  return timestamps.every((timestamp, index) => timestamp === sortedTimestamps[index]);
}

// Test: Verify false positive rate
function testFalsePositiveRate(events: IntegrityEvent[]): {
  totalEvents: number;
  technicalEvents: number;
  suspiciousEvents: number;
  falsePositiveRate: number;
} {
  const totalEvents = events.length;
  const technicalEvents = events.filter(
    (event) => event.type < IntegrityEventType.SESSION_INTERRUPTION
  ).length;
  const suspiciousEvents = events.filter(
    (event) => event.suspiciousContext?.severity === "high"
  ).length;

  const falsePositiveRate = technicalEvents > 0 ? suspiciousEvents / technicalEvents : 0;

  return {
    totalEvents,
    technicalEvents,
    suspiciousEvents,
    falsePositiveRate,
  };
}

// Test: Verify session recovery
function testSessionRecovery(
  originalEvents: IntegrityEvent[],
  recoveredEvents: IntegrityEvent[]
): boolean {
  // Check that all original events are present in recovered events
  const originalIds = new Set(originalEvents.map((event) => event.id));
  const recoveredIds = new Set(recoveredEvents.map((event) => event.id));

  return [...originalIds].every((id) => recoveredIds.has(id));
}

// ============================================================
// Example Usage
// ============================================================

// Example: Recording a camera disconnection event
function recordCameraDisconnection(
  sessionId: string,
  userId: string,
  technicalContext: { errorMessage?: string; browserAgent?: string }
) {
  // Check consent first
  const hasConsent = hasValidConsent(sessionId, IntegrityEventType.CAMERA_DISCONNECTED);

  if (!hasConsent) {
    console.warn("Consent not given for camera monitoring");
    return null;
  }

  return recordIntegrityEvent({
    sessionId,
    userId,
    type: IntegrityEventType.CAMERA_DISCONNECTED,
    technicalContext,
    suspiciousContext: {
      severity: "low",
      description: "Camera disconnected during interview",
      requiresReview: false,
    },
  });
}

// Example: Recording a tab visibility change event
function recordTabVisibilityChange(
  sessionId: string,
  userId: string,
  isVisible: boolean,
  technicalContext?: { browserAgent?: string }
) {
  const eventType = isVisible
    ? IntegrityEventType.TAB_VISIBILITY_CHANGE
    // When tab becomes hidden, we might record a different event
    : IntegrityEventType.TAB_VISIBILITY_CHANGE;

  return recordIntegrityEvent({
    sessionId,
    userId,
    type: eventType,
    metadata: { isVisible },
    suspiciousContext: {
      severity: isVisible ? "low" : "medium",
      description: isVisible ? "User left tab during interview" : "User returned to tab",
      requiresReview: isVisible && new Date().getTime() - new Date().getHours() * 60 * 60 > 0, // Outside proctored hours
    },
  );
}

// Export all necessary types and functions
export type {
  IntegrityEventType,
  IntegrityEvent,
  IntegrityConsent,
  IntegrityTimelineEvent,
};

export {
  recordIntegrityEvent,
  getIntegrityEvents,
  clearIntegrityEvents,
  getEventsBySeverity,
  recordConsent,
  hasValidConsent,
  testEventOrdering,
  testFalsePositiveRate,
  testSessionRecovery,
};