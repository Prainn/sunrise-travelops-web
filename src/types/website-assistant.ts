import type { BaseQueryParams, PageResult } from "./common";
import type { CatalogGroup, CatalogProfile, WebsiteInquiryInput, WebsiteItineraryInput, WebsiteResourceRecord } from "./website";

export type AssistantRegion = "cn-beijing" | "ap-southeast-1" | "cn-hongkong";
export type AssistantEmbeddingModel = "qwen3.7-text-embedding" | "text-embedding-v4";
export type AssistantDimensions = 1024 | 512 | 256;
export type AssistantServiceKey = "assistant" | "imports" | "vectors";

export interface AssistantCheckResult {
  at: string;
  model: string;
  ok: boolean;
  message: string;
}

export interface AssistantSettings {
  version: number;
  assistant: boolean;
  imports: boolean;
  vectors: boolean;
  workspace: string;
  region: AssistantRegion;
  model: AssistantEmbeddingModel;
  dimensions: AssistantDimensions;
  maskedKey: string | null;
  chatModel: string;
  checks: Partial<Record<AssistantServiceKey, AssistantCheckResult>>;
  installedAt: string;
  cutover: string;
}

export interface AssistantSettingsPayload {
  version: number;
  assistant: boolean;
  imports: boolean;
  vectors: boolean;
  workspace: string;
  region: AssistantRegion;
  model: AssistantEmbeddingModel;
  dimensions: AssistantDimensions;
  key?: string;
}

export type AssistantUsageView =
  | "features"
  | "people"
  | "sessions"
  | "turns"
  | "calls"
  | "day"
  | "month"
  | "models"
  | "quality";

export type AssistantUsageSort = "cost" | "turnCost" | "input" | "retryCost" | "time";

export type BillingProvider = "deepseek" | "bailian";

export interface BillingKeyOption {
  id: string;
  provider: BillingProvider;
  suffix: string;
  current: boolean;
  activatedAt: string | null;
  registeredAt: string;
  inferredFrom: string | null;
}

export interface AssistantUsageQuery extends BaseQueryParams {
  provider?: BillingProvider;
  keyId?: string;
  view?: AssistantUsageView;
  from?: string;
  to?: string;
  userId?: string;
  feature?: string;
  sessionId?: string;
  turnId?: string;
  model?: string;
  outcome?: string;
  sort?: AssistantUsageSort;
}

export interface AssistantUsageMetrics {
  records?: number | null;
  calls: number;
  activeDays: number;
  activeSessions: number;
  rounds: number;
  input: number | null;
  output: number | null;
  tokens: number | null;
  cacheHit?: number | null;
  cacheMiss?: number | null;
  cacheHitRate?: number | null;
  inputCost?: string | null;
  outputCost?: string | null;
  unallocatedCost?: string | null;
  cost: string | null;
  missingCost: number;
  missingUsage: number;
  sessionCost?: string | null;
  turnCost?: string | null;
  retries?: number | null;
  retryCost?: string | null;
  failures?: number | null;
  timeouts?: number | null;
  successRate?: number | null;
  meanMs?: number | null;
  p95Ms?: number | null;
  lastAt?: string | null;
}

export interface AssistantUsageRow extends AssistantUsageMetrics {
  key: string;
  name?: string;
  userId?: string;
  createdAt?: string;
  updatedAt?: string;
  deleted?: boolean;
  archived?: boolean;
  continued?: string | null;
  readOnly?: boolean;
  originalTokens?: number | null;
  lifetimeRounds?: number | null;
  lifetimeCost?: string | null;
  lifetimeTokens?: number | null;
  refs?: string[] | null;
  sessionId?: string | null;
  seq?: number | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  /** calls 视图使用底层列名 */
  id?: string;
  started_at?: string;
  user_id?: string | null;
  session_id?: string | null;
  turn_id?: string | null;
  feature?: string;
  step?: string;
  model?: string;
  outcome?: string;
  retry?: number;
  elapsed_ms?: number | null;
  context_tokens?: number | null;
  hits?: number | null;
}

export interface AssistantUsageQualityEffects {
  meanTurnMs: number | null;
  p95TurnMs: number | null;
  citations: number | null;
  retrieval: Record<string, number> | null;
  forms: {
    started: number;
    questioned: number;
    created: number;
    cancelled: number;
  } | null;
}

export interface AssistantUsageResponse extends PageResult<AssistantUsageRow> {
  currency: "CNY";
  cutover: string | null;
  billingKeys?: BillingKeyOption[];
  summary: AssistantUsageMetrics;
  effects?: AssistantUsageQualityEffects | null;
}

export type KnowledgeEntryView = "live" | "mine" | "review";
export type KnowledgeEntryState =
  | "draft"
  | "submitted"
  | "approved"
  | "returned"
  | "published"
  | "disabled"
  | "review";

export interface KnowledgeArticle {
  title: string;
  body: string;
  category: string;
  keywords: string[];
  resources: string[];
  parts: string[];
  conditions: string;
  months: number[];
  source: string;
  checkedOn?: string;
  validFrom?: string;
  validTo?: string;
}

export interface KnowledgeEntry {
  sourceMissing?: boolean;
  id: string;
  version: number;
  state: KnowledgeEntryState;
  content: KnowledgeArticle;
  owner_id?: string;
  published?: number | null;
  reason?: string;
  indexed?: boolean;
}

export interface KnowledgeHistoryRecord {
  entry_id: string;
  version: number;
  actor: string;
  action: string;
  created_at: string;
  content: KnowledgeArticle;
}

export interface KnowledgeEntriesQuery extends BaseQueryParams {
  keyword?: string;
  view?: KnowledgeEntryView;
  state?: KnowledgeEntryState | "";
}

export interface ImportLimits {
  bytes: number;
  rows: number;
  suffixes: string[];
}

export interface ImportFileRecord {
  id: string;
  filename: string;
  created_at: string;
  removed: boolean;
}

export type ImportPartState = "new" | "failed" | "done" | "skipped";
export type ImportCandidateKind = "resource" | "knowledge" | "question" | "archive";
export type ImportCandidateState = "pending" | "ignored" | "drafted" | "saved";
export type ImportComparisonState = "new" | "ambiguous" | "possibleDuplicate" | "compare";

export interface ImportSuggestion {
  kind: ImportCandidateKind;
  title: string;
  body: string;
  category: string;
  target: string;
  field: string;
  value: string;
  conditions: string;
}

export type ImportResourceGroup = CatalogGroup;

export interface ImportResourceMatch {
  group: ImportResourceGroup;
  record: WebsiteResourceRecord;
  profile?: CatalogProfile;
}

export interface ImportCandidate {
  id: string;
  part_id: string;
  kind: ImportCandidateKind;
  version: number;
  state: ImportCandidateState;
  knowledgeState?: KnowledgeEntryState;
  config_version: number;
  content: ImportSuggestion & { evidence?: string };
  original?: ImportResourceMatch[];
  current?: ImportResourceMatch[];
  comparison?: ImportComparisonState;
}

export interface ImportPart {
  id: string;
  file_id: string;
  ordinal: number;
  location: string;
  body: string | null;
  warning: string;
  state: ImportPartState;
  candidates: ImportCandidate[];
}

export interface ImportPartsResponse extends PageResult<ImportPart> {
  configVersion?: number;
}

export interface ImportExtractResultItem {
  id: string;
  state: string;
  reason: string;
}

export interface ImportExtractResponse {
  id: string;
  results: ImportExtractResultItem[];
}

export type ImportDecisionPayload =
  | { action: "ignore"; items: { id: string; version: number }[] }
  | { action: "replace"; items: [{ id: string; version: number }]; values: ImportSuggestion[] }
  | { action: "draft"; items: { id: string; version: number }[]; content: KnowledgeArticle };

export interface ImportResourceChange extends ImportResourceMatch {
  action: "create" | "update";
}

export interface ImportResourcesPayload {
  configVersion: number;
  items: {
    id: string;
    version: number;
    change: ImportResourceChange;
  }[];
}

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
  failure?: "insufficient_balance";
  stage?: "search" | "answer";
  entry?: boolean;
  intake?: boolean;
  previewHint?: boolean;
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
  searchSnippet?: string | null;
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
  results?: AssistantFormResult[];
  intakeRecords?: AssistantRecordSummary[];
}

export interface AssistantRecordSummary {
  turnId: string;
  seq: number;
  attempt: number;
  kind: "entry" | "extract" | "correct" | "manual";
  version: number | null;
  recordedAt: string;
  saved: boolean;
}

export interface AssistantRecordDetail {
  question: string;
  answer: string;
  original: { role: "user" | "assistant"; text: string }[];
  stage: "request" | "reply" | "json" | "decode" | "map" | "merge" | "preview" | "stopped" | "done";
  problem?: string;
  model?: string;
  request?: { role: "user" | "assistant"; content: string }[];
  rawReply?: string;
  finishReason?: string;
  invalidFields?: { path: (string | number)[]; code: string }[];
  decoded?: unknown;
  mapped?: unknown;
  before?: AssistantFormFields;
  manual?: AssistantFormFields;
  merged?: AssistantFormFields;
  expanded?: AssistantFormFields;
  fields?: AssistantFormFields;
  preview?: Pick<AssistantFormPreview, "questions" | "issues" | "changes" | "locations" | "destinationNames" | "inquiry" | "plan">;
  saved: { inquiry: { code: string }; plan: { code: string } } | null;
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
  refId?: string;
  order?: number;
  name: string;
  fee: AssistantFormFeeState;
  show: boolean;
  description: string;
  manual: boolean;
}

export interface AssistantFormTransport {
  order?: number;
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
  refId?: string;
  name: string;
  tier?: "A" | "B" | "C" | "D";
  room: string;
  breakfast?: boolean;
}

export interface AssistantFormDay {
  noStay?: boolean;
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
  originalMessage?: string;
  contactChannel?: string;
  acquisitionSource?: string;
  destinations?: string[];
  customerName?: string;
  contactInfo?: string;
  country?: string;
  requirements?: string;
  plannedDays?: number | null;
  startDate?: string | null;
  serviceDates?: string[] | null;
  pax?: number | null;
  title?: string;
  days?: AssistantFormDay[];
}

export interface AssistantFormMessage {
  turnId: string;
  role: "user" | "assistant";
}

export interface AssistantFormStartPayload {
  requestId: string;
  sessionId: string;
  messages: AssistantFormMessage[];
  ownerId?: string;
  inquiryId?: string;
  source?:
    | { channel: "mail"; id: string; messageId: string; version: number }
    | { channel: "whatsapp"; id: string; version: number };
}

export interface AssistantFormLocation {
  message: string;
  field: string;
  day?: number;
  index?: number;
}

export interface AssistantFormPreview {
  questions?: string[];
  locations?: AssistantFormLocation[];
  differences?: { day: number; index: number; name: string; before: string; after: string }[];
  destinationNames?: string[];
  requestedTier?: AssistantFormHotel["tier"] | null;
  owner?: string;
  issues: string[];
  changes: string[];
  coveredDays: number[];
  inquiry: WebsiteInquiryInput & { countryItemId?: string; plannedDays?: number };
  plan: WebsiteItineraryInput & { configVersion: number; inquiryVersion: number; days: Record<string, unknown>[] };
}

export interface AssistantFormResult {
  /** 当前行程概况只在会话重新读取并通过权限检查后提供。 */
  duration?: number;
  hotelNights?: number;
  serviceDates?: string[] | null;
  startDate?: string | null;
  status?: "draft" | "quoted";
  inquiryId: string;
  code: string;
  itineraryId: string;
  itineraryCode: string;
}

export interface AssistantFormTask {
  id: string;
  session_id: string;
  state: "processing" | "incomplete" | "ready" | "created" | "cancelled" | "invalidated";
  version: number;
  payload: {
    start: AssistantFormStartPayload;
    original: string[];
    fields: AssistantFormFields;
    previousFields?: AssistantFormFields;
    letterOptions?: { id: number; start: number; end: number }[];
    preview: AssistantFormPreview;
    corrections: string[];
    /** Questions shown before the corresponding zero-based correction. */
    questionsBefore?: Record<number, string[]>;
    requests: string[];
  } | null;
  result: AssistantFormResult | null;
}

export type AssistantFormChangePayload =
  | { version: number; action: "cancel" }
  | { version: number; action: "move"; sessionId: string }
  | { version: number; action: "correct"; requestId: string; note?: string; patch?: AssistantFormFields };
