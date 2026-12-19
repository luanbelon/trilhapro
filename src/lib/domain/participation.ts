import type { InterestStatus } from "@prisma/client";

export type ParticipationDecision = "INTERESTED" | "DECIDE_LATER" | "NOT_INTERESTED";

export function applyParticipationDecision(decision: ParticipationDecision): {
  interestStatus: InterestStatus;
  archived: boolean;
  generateTrail: boolean;
  keepAlerts: boolean;
} {
  if (decision === "NOT_INTERESTED") {
    return { interestStatus: "NOT_INTERESTED", archived: true, generateTrail: false, keepAlerts: false };
  }
  if (decision === "DECIDE_LATER") {
    return { interestStatus: "DECIDE_LATER", archived: false, generateTrail: false, keepAlerts: true };
  }
  return { interestStatus: "INTERESTED", archived: false, generateTrail: false, keepAlerts: true };
}

export function canGenerateTrail(input: {
  interestStatus: InterestStatus;
  positionId: string | null;
  requirementsConfirmed: boolean;
  trailConfirmed: boolean;
}): boolean {
  return (
    input.interestStatus === "INTERESTED" &&
    Boolean(input.positionId) &&
    input.requirementsConfirmed &&
    input.trailConfirmed
  );
}
