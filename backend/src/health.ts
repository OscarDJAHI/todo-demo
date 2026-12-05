/**
 * Payload renvoyé par GET /health : `{ status: "ok", timestamp: "<ISO 8601>" }`.
 */
export interface HealthPayload {
  status: "ok";
  timestamp: string;
}

export function healthPayload(now: Date = new Date()): HealthPayload {
  return { status: "ok", timestamp: now.toISOString() };
}
