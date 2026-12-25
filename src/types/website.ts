import type { BaseQueryParams } from "@/types/common";
import type { DirectLedgerOrderStatus, DirectLedgerWorkflowStatus } from "@/types/direct-ledger";
import type {
  CatalogGroup,
  CatalogJourney,
  CatalogPlace,
  CatalogProfile,
  CatalogRow,
  CatalogStandaloneGroup,
  CatalogTrain,
} from "@/types/website-catalog";

export * from "@/types/website-catalog";

export type WebsiteBusinessUnit = "linxi" | "website";
export type FeeState =
  "INCLUDED" | "EXCLUDED" | "OPTIONAL" | "RECOMMENDED" | "SELF_PAY" | "UNKNOWN";
export type TransportMode = "hsr" | "private_vehicle" | "flight" | "other";
export type WebsiteHotelTier = "A" | "B" | "C" | "D";
export type ConfigStatus = "enabled" | "disabled";
export interface ConfigBase {
  id: string;
  status: ConfigStatus;
}
export interface WebsiteCity extends ConfigBase {
  nameZh: string;
  nameEn: string;
  resourceId: string | null;
  imageId?: string | null;
}
export interface WebsiteConfigHotel extends ConfigBase {
  cityId: string;
  nameZh: string;
  nameEn: string;
  resourceId: string | null;
  price: string;
  address?: string;
}
export interface WebsiteAttraction extends ConfigBase {
  cityId: string;
  parentId: string | null;
  nameZh: string;
  nameEn: string;
  resourceId: string | null;
  kind: "attraction" | "component";
  chargeable: boolean;
  price: string;
  descriptionZh: string;
  descriptionEn: string;
  recommendedMonths: number[];
  address?: string;
  imageId?: string | null;
}
export interface WebsiteRouteVehicleOption {
  vehicleType: string;
  durationMinutes: number | null;
}
export interface WebsiteRoute extends ConfigBase {
  /** Only private_vehicle carries per-vehicle durations. */
  vehicleOptions?: WebsiteRouteVehicleOption[];
  distanceKm?: string | null;
  durationMinutes?: number | null;
  fromCityId: string;
  toCityId: string;
  mode: TransportMode;
  nameZh: string;
  nameEn: string;
  feeState: FeeState;
}
export interface WebsitePattern extends ConfigBase {
  cityId: string;
  nameZh: string;
  nameEn: string;
  attractionIds: string[];
}
export interface WebsiteSkeleton extends ConfigBase {
  nameZh: string;
  nameEn: string;
  days: Array<{ cityId: string; patternId: string | null }>;
}
export interface WebsiteTemplate extends ConfigBase {
  name: string;
  code: string;
  zh: string;
  en: string;
}
export interface WebsiteConfig {
  version: number;
  cities: WebsiteCity[];
  attractions: WebsiteAttraction[];
  hotels: WebsiteConfigHotel[];
  routes: WebsiteRoute[];
  patterns: WebsitePattern[];
  skeletons: WebsiteSkeleton[];
  templates: WebsiteTemplate[];
}
export type WebsiteConfigGroup = Exclude<keyof WebsiteConfig, "version">;
export type WebsiteResourceGroup = WebsiteConfigGroup | CatalogStandaloneGroup;
export type WebsiteConfigRecord = WebsiteConfig[WebsiteConfigGroup][number];
export type WebsiteResourceRecord = WebsiteConfigRecord | CatalogPlace | CatalogJourney | CatalogTrain;
export interface WebsiteConfigOption {
  id: string;
  value: string;
  label: string;
}

export interface WebsiteConfigPage {
  version: number;
  list: WebsiteConfigRecord[];
  total: number;
  page: number;
  pageSize: number;
  references: Record<string, string>;
}
export interface WebsiteConfigListQuery {
  status?: ConfigStatus;
  businessUnit: WebsiteBusinessUnit;
  version?: number;
  page: number;
  pageSize: number;
  keyword?: string;
  cityId?: string;
  fromCityId?: string;
  toCityId?: string;
  mode?: TransportMode;
  excludeId?: string;
}
export interface WebsiteResourceFormProps {
  version: number;
  businessUnit: WebsiteBusinessUnit;
  references: Record<string, string>;
  editable: boolean;
  saving: boolean;
  saveRecord: (record: WebsiteResourceRecord, isNew: boolean, profile?: CatalogProfile) => Promise<boolean>;
}
export interface WebsiteConfigEditorProps extends WebsiteResourceFormProps {
  deleteRecord: (id: string) => Promise<boolean>;
}
export interface WebsiteCatalogEditorProps<TRecord = WebsiteResourceRecord, TProfile = CatalogProfile>
  extends WebsiteResourceFormProps {
  /** Import review uses the form alone and stages changes until batch confirmation. */
  importReview?: { create: boolean; target: string; close: () => void };
  rows?: CatalogRow<TRecord, TProfile>[];
  deleteRecord?: WebsiteConfigEditorProps["deleteRecord"];
  catalogGroup?: CatalogGroup;
}

/** 客户资料按咨询保存；国家、天数、日期和人数未知时为 null。 */
export interface InboxCustomerNotes {
  conversationId: string;
  /** 当前会话版本。 */
  version: number;
  /** 有效称呼：人工称呼优先，清空后使用来源渠道提供的名称。 */
  customerName: string;
  countryItemId: string | null;
  plannedDays: number | null;
  startDate: string | null;
  pax: number | null;
  contactInfo: string;
  /** 独立站启用城市 ID，有序且不重复。 */
  destinations: string[];
  /** 客户原始消息。 */
  requirements: string;
  internalRemark: string;
  /** 资料最后保存时间，未保存为 null。 */
  updatedAt: string | null;
}
export type InboxCustomerNotesForm = Omit<InboxCustomerNotes, "conversationId" | "version" | "updatedAt">;
/** 全量保存请求体。 */
export type InboxCustomerNotesInput = InboxCustomerNotesForm & { version: number };

export interface WebsiteInquiryInput {
  businessUnit?: WebsiteBusinessUnit;
  countryItemId: string;
  customerName: string;
  plannedDays: number;
  requirements: string;
  ownerId?: string;
  contactInfo: string;
  receivedAt: string | null;
  contactChannel: string;
  whatsappSourceId: string;
  websiteInquiryNo: string;
  landingPage: string;
  acquisitionSource: string;
  startDate: string | null;
  /** 仅独立站：升序自选服务日；null 为连续模式，更新省略则保留原清单。 */
  serviceDates?: string[] | null;
  pax: number | null;
  destinations: string[];
  internalRemark: string;
  status?: "new" | "planning" | "quoted" | "lost" | "archived";
  lostReason: string;
}
export interface WebsiteInquiry extends WebsiteInquiryInput {
  mailSource?: { threadId: string; messageId: string; mailbox: string } | null;
  canEdit?: boolean;
  canArchive?: boolean;
  canCreateItinerary?: boolean;
  canTransfer?: boolean;
  canDelete?: boolean;
  businessUnit: WebsiteBusinessUnit;
  hasActiveTour: boolean;
  hasLockedItinerary?: boolean;
  tripCardId?: string | null;
  confirmedItineraryId?: string | null;
  countryCode: string | null;
  countryOrRegion: string;
  id: string;
  code: string;
  ownerId: string;
  owner: string;
  status: "new" | "planning" | "quoted" | "lost" | "archived";
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface WebsiteItem {
  id: string;
  attractionId: string | null;
  nameZh: string;
  nameEn: string;
  descriptionZh: string;
  descriptionEn: string;
  appears: boolean;
  feeState: FeeState;
}
export interface WebsiteLeg {
  isAirportPickup?: boolean;
  isAirportDropoff?: boolean;
  vehicleType?: string | null;
  distanceKm?: string | null;
  durationMinutes?: number | null;
  showInMileage?: boolean;
  id: string;
  routeId: string | null;
  fromCityId: string;
  toCityId: string;
  mode: TransportMode;
  nameZh: string;
  nameEn: string;
  feeState: FeeState;
}
export type WebsiteHotelPricingMode = "tiered" | "nightly";
export interface WebsiteHotelStay {
  nightlyOnly?: boolean;
  nightlySelected?: boolean;
  nightlyRooms?: number | null;
  nightlyRate?: string | null;
  id: string;
  tier: WebsiteHotelTier;
  cityId: string;
  configHotelId: string | null;
  resourceId: string | null;
  nameZh: string;
  nameEn: string;
  roomType: string;
  breakfastIncluded: boolean;
}
export interface WebsiteMeal {
  id: string;
  slot: "breakfast" | "lunch" | "dinner";
  resourceId: string | null;
  restaurantZh: string;
  restaurantEn: string;
  feeState: FeeState;
}
export interface WebsiteService {
  id: string;
  nameZh: string;
  nameEn: string;
  appears: boolean;
  feeState: FeeState;
}
export interface WebsiteDay {
  eventOrder?: string[];
  id: string;
  dayNumber: number;
  departCityId: string;
  endCityId: string;
  /** 独立站按到访顺序保存的配置城市 ID。 */
  viaCityIds?: string[];
  overnightCityId: string | null;
  items: WebsiteItem[];
  legs: WebsiteLeg[];
  hotels: WebsiteHotelStay[];
  meals: WebsiteMeal[];
  guideLanguage: string;
  services: WebsiteService[];
  /**
   * 仅独立站：逐日内部备注，最多 200 字，只在内部界面展示。
   * 响应按日返回字符串；保存时 "" 清空，省略则按日 ID 保留原值；霖熹只能为空。
   */
  internalRemark?: string;
}
export type WebsitePriceCategory = "hotel" | "guide" | "vehicle" | "attraction" | "meal";
export interface WebsitePriceComponent {
  category: WebsitePriceCategory;
  unitPrice: string | null;
  showInPdf: boolean;
}
/** 报价组合唯一键为 [vehicleType, hotelTier]；null 表示无专车/不住宿。 */
export interface WebsiteVehiclePriceInput {
  priceComponents?: WebsitePriceComponent[];
  vehicleType: string | null;
  hotelTier: WebsiteHotelTier | null;
  unitPrice: string | null;
}
/** 响应中的司机/导游由服务端按行程派生，只读，不回传。 */
export interface WebsiteVehiclePrice extends WebsiteVehiclePriceInput {
  includesDriver?: boolean;
  includesGuide?: boolean;
}
export interface WebsiteQuotationOptions {
  vehicleTypes: (string | null)[];
  hotelTiers: (WebsiteHotelTier | null)[];
  includesDriver: boolean;
  includesGuide: boolean;
  driverDays: number[];
  guideServices: { dayNumber: number; language: string }[];
}
export interface WebsiteItineraryInput {
  hotelPricingMode?: WebsiteHotelPricingMode;
  nightlyShowHotelPrice?: boolean;
  nightlyVehiclePrices?: WebsiteVehiclePriceInput[];
  reorderDraft?: WebsiteReorderDraft | null;
  title: string;
  duration: number;
  startDate: string | null;
  /** Dn 对应 serviceDates[n - 1]；null 为连续模式。 */
  serviceDates?: string[] | null;
  pax: number | null;
  configVersion: number;
  days: WebsiteDay[];
  deletedDays?: { day: WebsiteDay; originalDate: string | null }[];
  vehiclePrices: WebsiteVehiclePriceInput[];
}
/** 响应只读：绑定 configVersion 的景点参考价，不回传保存/validate。 */
export interface WebsiteAttractionPriceReference {
  configVersion: number;
  items: Array<{
    dayId: string;
    itemId: string;
    attractionId: string | null;
    chargeable: boolean | null;
    price: string | null;
  }>;
  total: string;
}
export interface WebsiteItinerary extends WebsiteItineraryInput {
  canEditItinerary?: boolean;
  canConfirmItinerary?: boolean;
  canDownloadItinerary?: boolean;
  attractionPriceReference?: WebsiteAttractionPriceReference;
  vehiclePrices: WebsiteVehiclePrice[];
  quotationOptions?: WebsiteQuotationOptions;
  businessUnit: WebsiteBusinessUnit;
  id: string;
  inquiryId: string;
  code: string;
  status: "draft" | "quoted";
  quotedAt?: string | null;
  customerConfirmed?: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}
export interface WebsiteValidation {
  templateCode?: string;
  code: string;
  severity: "ERROR" | "WARNING";
  message: string;
  dayNumber?: number;
  target?:
    | { kind: "basics" | "prices" | "reorder" | "reschedule" | "addTransport" }
    | { kind: "event"; id: string }
    | { kind: "hotel"; tier?: WebsiteHotelTier; id?: string };
}
export interface WebsiteOutputDay {
  day: string;
  depart: string;
  transportation: string;
  sightseeing: string;
  hotel: string;
  meal: string;
}
export interface WebsiteOutput {
  hotelPricingMode?: WebsiteHotelPricingMode;
  nightlyHotelTotal?: string;
  title: string;
  itinerary: WebsiteOutputDay[];
  inclusions: string[];
  exclusions: string[];
  hotelOptions: Array<{
    tier: WebsiteHotelTier;
    city: string;
    hotel: string;
    roomType: string;
    roomCount?: number;
    nightlyRate?: string;
    subtotal?: string;
    checkoutDate?: string;
    tierLabel?: string;
    startDay?: number;
    endDay?: number;
    /** 自选服务日的实际首末入住日期。 */
    startDate?: string;
    endDate?: string;
    nights?: number;
    breakfastIncluded?: boolean;
  }>;
  quotation: Array<{
    vehicle: string;
    price: string;
    vehicleType?: string | null;
    hotelTier?: WebsiteHotelTier | null;
    hotelCategory?: string;
    includesDriver?: boolean;
    includesGuide?: boolean;
    pax?: number | null;
    unitPrice?: string;
    totalPrice?: string | null;
    priceComponents?: Array<{ category: WebsitePriceCategory; unitPrice: string }>;
  }>;
  teamStandard?: Array<{
    category: "hotel" | "meal" | "entry" | "service" | "driver" | "transport";
    included: string[];
  }>;
  mileage?: Array<{ route: string; distanceKm: string | null; durationMinutes: number | null; vehicleType?: string | null; transport: string }>;
  quotationServices?: WebsiteQuotationOptions;
  notes: string[];
  /** Separate statement below NOTES. */
  noShopping?: string;
}
export interface WebsitePreview {
  /** 历史冻结快照可能没有此字段，以已存双语输出为准。 */
  includeNoShopping?: boolean;
  itineraryId: string;
  sourceVersion: number;
  inquiryVersion: number;
  configVersion: number;
  schemaVersion: 6;
  /** 连续 7、自选 8，历史冻结可为 1–6。 */
  validationVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  /** 仅自选模式：冻结时的服务日期。 */
  serviceDates?: string[];
  issues: WebsiteValidation[];
  english: WebsiteOutput;
  chinese: WebsiteOutput;
}
export interface WebsiteQuotation extends WebsitePreview {
  id: string;
  code: string;
  confirmedAt: string;
  confirmedBy: string;
  acknowledgedWarnings: string[];
}
export type WebsiteLogReferenceKind =
  | "day"
  | "event"
  | "item"
  | "leg"
  | "hotel"
  | "meal"
  | "service"
  | "guide"
  | "city"
  | "attraction"
  | "route"
  | "configHotel"
  | "sharedHotel"
  | "restaurant"
  | "owner"
  | "country";
export interface WebsiteLogReference {
  ref: WebsiteLogReferenceKind;
  nameZh?: string;
  nameEn?: string;
  dayNumber?: number;
  hotelTier?: string;
  mealSlot?: string;
  mode?: string;
  code?: string;
  source?: "entry";
}
export interface WebsiteInquiryLogChange {
  path: string;
  kind: "added" | "removed" | "changed";
  before: unknown;
  after: unknown;
  context?: {
    dayNumber?: number;
    nameZh?: string;
    nameEn?: string;
    hotelTier?: WebsiteHotelTier | null;
    mealSlot?: string;
    vehicleType?: string;
  };
}
export interface WebsiteInquiryLogDisplayChange {
  fields: string[];
  kind: "added" | "removed" | "changed";
  before: unknown;
  after: unknown;
  context?: WebsiteInquiryLogChange["context"];
}
export interface WebsiteInquiryLog {
  id: string;
  inquiryId: string;
  inquiryCode: string;
  businessUnit: WebsiteBusinessUnit;
  /** 十类已知动作外，历史未知值保留原编码 */
  action: string;
  occurredAt: string;
  operatorId: string;
  operatorName: string;
  operatorUsername: string | null;
  targetType: "inquiry" | "itinerary";
  targetId: string;
  targetCode: string | null;
  summary: string | null;
  detail: string;
  metadata: {
    creationMode?: "copy";
    sourceId?: string;
    sourceCode?: string;
    transferReason?: string;
    lostReason?: string;
    quotationCode?: string;
  };
  /** null 表示历史日志未记录字段差异，[] 表示确无字段差异 */
  changes: WebsiteInquiryLogChange[] | null;
  /** null 表示历史日志未记录字段差异，[] 表示无独立展示的字段变化；版本错开时可能缺失 */
  displayChanges?: WebsiteInquiryLogDisplayChange[] | null;
}
export interface WebsiteInquiryLogReport {
  totalOperations: number;
  inquiryCount: number;
  operatorCount: number;
  changedFields: number;
  logsWithoutChanges: number;
  byAction: { action: string; count: number }[];
}
export interface WebsiteInquiryLogOperator {
  id: string;
  name: string;
  username: string | null;
}

/** Unapplied board edits; canonical details stay in their structured tables. */
export interface WebsiteReorderDraft {
  removedItemIds?: string[];
  transportCopies?: WebsiteLeg[];
  dayIds: string[];
  addedDayIds: string[];
  deletedDays: { id: string; dayNumber: number; date: string | null }[];
  placements: { dayId: string; itemIds: string[] }[];
  copies: { id: string; sourceId: string; parentId: string; dayId: string; placed: boolean }[];
  overnight: { dayId: string; cityId: string }[];
}

export type InboxBusinessLinkChannel = "whatsapp" | "mail";
export type InboxBusinessCandidateKind = "inquiry" | "ledger";

export interface InboxBusinessCandidateQuery extends BaseQueryParams {
  kind: InboxBusinessCandidateKind;
  keyword?: string;
}

/** WhatsApp 与邮件会话补关联已有询盘/台账的候选项（§27）。 */
export interface InboxBusinessCandidate {
  id: string;
  ownerId: string;
  ownerName: string;
  inquiryId: string | null;
  inquiryCode: string | null;
  customerName: string | null;
  contactInfo: string | null;
  startDate: string | null;
  pax: number | null;
  destinations: string[] | null;
  inquiryStatus: WebsiteInquiry["status"] | null;
  ledgerId: string | null;
  orderNo: string | null;
  itinerary: string | null;
  departureDate: string | null;
  orderStatus: DirectLedgerOrderStatus | null;
  reviewedAt: string | null;
  workflowStatus: DirectLedgerWorkflowStatus | null;
  locksAssignment: boolean;
  disabledReason: string | null;
}

export interface InboxBusinessLinkInput {
  inquiryId: string;
  ledgerId?: string;
  version: number;
  confirmAssignmentLock: boolean;
}

export interface InboxBusinessLinkResult {
  inquiryId: string;
  ledgerId: string | null;
  changed: boolean;
}
