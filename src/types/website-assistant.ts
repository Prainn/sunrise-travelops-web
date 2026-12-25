import type { PageResult } from "./common";
import type { WebsiteInquiryInput, WebsiteItineraryInput } from "./website";

export type AssistantFeedback = "helpful" | "wrong" | "missing" | "unhelpful" | null;
export type AssistantTurnState = "running" | "done" | "failed" | "stopped";
export type AssistantRetrievalStatus = "found" | "empty" | "inapplicable" | "forbidden" | "failed";
export type AssistantSemanticStatus = "ok" | "disabled" | "failed" | "incomplete";

export interface AssistantTurnSource {
  id: string;
  version: number;
  kind: string;
  title: string;
  checkedOn?: string;
  validFrom?: string;
  validTo?: string;
  verified: boolean;
  cited: boolean;
}

export interface AssistantTurnMetrics {
  stage?: "search" | "answer";
  resources?: boolean | AssistantRetrievalStatus;
  knowledge?: boolean | AssistantRetrievalStatus;
  semantic?: AssistantSemanticStatus;
  partial?: string;
  citations?: number;
}

export interface AssistantTurn {
  id: string;
  session_id: string;
  seq: number;
  kind: "chat" | "form";
  question: string;
  answer: string;
  refs: string[];
  sources: AssistantTurnSource[];
  state: AssistantTurnState;
  feedback: AssistantFeedback;
  attempts: number;
  metrics: AssistantTurnMetrics | null;
  started_at: string;
  finished_at: string | null;
}

export interface AssistantSession {
  id: string;
  title: string;
  rounds: number;
  tokens: number;
  estimated: boolean;
  version: number;
  archived: boolean;
  continued: string | null;
  updatedAt: string;
  warning: boolean;
  readOnly: boolean;
}

export interface AssistantSessionsResponse extends PageResult<AssistantSession> {
  enabled: boolean;
}

export interface AssistantSessionDetail extends AssistantSession {
  continuedValid: boolean;
  turns: AssistantTurn[];
  references: string[];
  tasks: string[];
}

export type AssistantFormOrigin =
  | { channel: "mail"; id: string; messageId: string; version: number; label?: string }
  | { channel: "whatsapp"; id: string; version: number; label?: string };

export type AssistantFormFeeState =
  | "INCLUDED"
  | "EXCLUDED"
  | "OPTIONAL"
  | "SELF_PAY"
  | "RECOMMENDED"
  | "UNKNOWN";

export interface AssistantFormActivity {
  name: string;
  fee: AssistantFormFeeState;
  show: boolean;
  description: string;
  manual: boolean;
}

export interface AssistantFormTransport {
  name: string;
  from: string;
  to: string;
  mode: "hsr" | "private_vehicle" | "flight" | "other";
  fee: AssistantFormFeeState;
  pickup: boolean;
  dropoff: boolean;
}

export interface AssistantFormMeal {
  slot: "breakfast" | "lunch" | "dinner";
  name: string;
  fee: AssistantFormFeeState;
}

export interface AssistantFormHotel {
  name: string;
  tier?: "A" | "B" | "C" | "D";
  room: string;
  breakfast?: boolean;
}

export interface AssistantFormDay {
  number: number;
  depart: string;
  via: string[];
  end: string;
  overnight: string;
  visits: AssistantFormActivity[];
  transport: AssistantFormTransport[];
  meals: AssistantFormMeal[];
  hotels: AssistantFormHotel[];
  services: AssistantFormActivity[];
  guide: string;
  internal: string;
}

export interface AssistantFormFields {
  customerName?: string;
  contactInfo?: string;
  country?: string;
  requirements?: string;
  plannedDays?: number;
  startDate?: string | null;
  serviceDates?: string[] | null;
  pax?: number | null;
  title?: string;
  days?: AssistantFormDay[];
  unresolved?: string[];
}

export interface AssistantFormStartPayload {
  requestId: string;
  sessionId: string;
  messages: string[];
  inquiryId?: string;
  source?:
    | { channel: "mail"; id: string; messageId: string; version: number }
    | { channel: "whatsapp"; id: string; version: number };
}

export interface AssistantFormPreview {
  issues: string[];
  changes: string[];
  coveredDays: number[];
  inquiry: WebsiteInquiryInput & { countryItemId?: string; plannedDays?: number };
  plan: WebsiteItineraryInput & { configVersion: number; inquiryVersion: number; days: Record<string, unknown>[] };
}

export interface AssistantFormTask {
  id: string;
  session_id: string;
  state: "incomplete" | "ready" | "created" | "cancelled";
  version: number;
  payload: {
    start: AssistantFormStartPayload;
    original: string[];
    fields: AssistantFormFields;
    preview: AssistantFormPreview;
    corrections: string[];
    requests: string[];
  } | null;
  result: {
    inquiryId: string;
    code: string;
    itineraryId: string;
    itineraryCode: string;
  } | null;
}

export type AssistantFormChangePayload =
  | { version: number; action: "cancel" }
  | { version: number; action: "move"; sessionId: string }
  | { version: number; action: "correct"; requestId: string; note: string; patch?: AssistantFormFields };
