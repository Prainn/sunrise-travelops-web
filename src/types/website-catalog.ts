import type { ConfigStatus, TransportMode, WebsiteBusinessUnit } from "./website";

export type CatalogProfileGroup = "cities" | "hotels" | "attractions" | "routes";
export type CatalogStandaloneGroup = "places" | "journeys" | "trains";
export type CatalogGroup = CatalogProfileGroup | CatalogStandaloneGroup;

export type CatalogQualityFilter = "missing" | "expired" | "pending";
export type CatalogDirection = "one_way" | "round_trip" | "full";

export type CatalogPlaceType =
  | "airport"
  | "station"
  | "bus_station"
  | "pier"
  | "center"
  | "area"
  | "town"
  | "village"
  | "gate"
  | "meeting"
  | "parking"
  | "other";

export type CatalogGateDirection = "in" | "out" | "both";

export type CatalogTravelMode =
  | "private_vehicle"
  | "taxi"
  | "bus"
  | "shuttle"
  | "walk"
  | "rail"
  | "flight"
  | "other";

export type CatalogEstimateKind = "map" | "experience" | "peak" | "buffer";
export type CatalogExpenseUnit = "vehicle" | "person" | "time";
export type CatalogStopKind = "board" | "alight" | "transfer" | "stop";
export type CatalogTrainType = "hsr" | "emu" | "intercity" | "other";
export type CatalogTrainService = "normal" | "suspended" | "unknown";
export type CatalogTrainSort = "departure" | "arrival" | "duration" | "price";

export type CatalogTicketUnit = "person" | "time" | "group" | "vehicle";
export type CatalogTicketRequirement = "required" | "conditional" | "recommended" | "optional";
export type CatalogTicketPricing = "fixed" | "percent" | "free" | "unknown";
export type CatalogTicketChannel = "listed" | "online" | "onsite" | "group";
export type CatalogPolicyRelation = "all" | "any";
export type CatalogPolicyConditionKind = "age" | "height_cm" | "identity" | "document" | "other";
export type CatalogVisitKind = "basic" | "recommended" | "extra";
export type CatalogOpeningLevel = "weekly" | "season" | "date";
export type CatalogExperienceKind = "transport" | "hike" | "experience" | "show" | "facility" | "service";

export interface CatalogEvidence {
  source?: string;
  sourceUrl?: string;
  checkedOn?: string;
  validFrom?: string;
  validTo?: string;
  pending?: boolean;
  notes?: string;
}

export interface CatalogCoordinates {
  lng: number;
  lat: number;
  system: string;
}

export interface CatalogPlace {
  id: string;
  status: ConfigStatus;
  nameZh: string;
  nameEn: string;
  aliases?: string[];
  evidence?: CatalogEvidence;
  cityId: string;
  type: CatalogPlaceType;
  parentId?: string;
  address?: string;
  mapSource?: string;
  mapUrl?: string;
  mapId?: string;
  coordinates?: CatalogCoordinates;
  pickup?: string;
  advanceMinutes?: number;
  waitMinutes?: number;
  parking?: string;
  walkMinutes?: number;
  features?: string;
  dining?: string;
  access?: string;
  lodging?: string;
  attractionId?: string;
  gateDirection?: CatalogGateDirection;
  recommended?: boolean;
}

export interface CatalogCityArrival {
  id: string;
  hubId: string;
  journeyId?: string;
  advice?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogCityProfile {
  id: string;
  aliases?: string[];
  evidence?: CatalogEvidence;
  overview?: string;
  minDays?: number;
  recommendedDays?: number;
  maxDays?: number;
  bestMonths?: number[];
  areaIds?: string[];
  tips?: string;
  lodging?: string;
  arrivals?: CatalogCityArrival[];
}

export interface CatalogHotelProfile {
  id: string;
  aliases?: string[];
  evidence?: CatalogEvidence;
  areaId?: string;
  grade?: string;
  lodgingType?: string;
  assessment?: string;
  directAccess?: boolean;
  vehicleTypes?: string[];
  parkingAvailable?: boolean;
  parking?: string;
  dropOffId?: string;
  walkMeters?: number;
  walkMinutes?: number;
  transfer?: string;
  breakfast?: boolean;
  rateIncludesBreakfast?: boolean;
  meals?: boolean;
  advanceBooking?: boolean;
  hotWater?: boolean;
  power?: string;
  hygiene?: string;
  soundproofing?: string;
}

export interface CatalogRouteProfile {
  id: string;
  evidence?: CatalogEvidence;
}

export type CatalogEndpoint =
  | { cityId: string; kind: "city" }
  | { cityId: string; kind: "place" | "attraction" | "hotel"; id: string };

export interface CatalogJourneyEstimate {
  id: string;
  kind: CatalogEstimateKind;
  minMinutes: number;
  maxMinutes?: number;
  vehicleType?: string;
  conditions?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogJourneyExpense {
  id: string;
  mode: CatalogTravelMode;
  unit: CatalogExpenseUnit;
  amount?: string;
  min?: string;
  max?: string;
  conditions?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogJourneyStop {
  id: string;
  kind: CatalogStopKind;
  placeId?: string;
  label?: string;
  walkMinutes?: number;
  evidence?: CatalogEvidence;
}

export interface CatalogJourneyTransit {
  line: string;
  first?: string;
  last?: string;
  nextDay?: boolean;
  intervalMinutes?: number;
  dispatch?: string;
}

export interface CatalogJourney {
  id: string;
  status: ConfigStatus;
  nameZh: string;
  nameEn?: string;
  evidence?: CatalogEvidence;
  from: CatalogEndpoint;
  to: CatalogEndpoint;
  routeId?: string;
  mode: CatalogTravelMode;
  distanceKm?: string;
  estimates?: CatalogJourneyEstimate[];
  expenses?: CatalogJourneyExpense[];
  roads?: string[];
  vehicleTypes?: string[];
  restrictions?: string;
  stops?: CatalogJourneyStop[];
  transit?: CatalogJourneyTransit;
}

export interface CatalogTrainFare {
  id: string;
  seat: string;
  price?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogTrain {
  id: string;
  status: ConfigStatus;
  evidence?: CatalogEvidence;
  linkId: string;
  number: string;
  type: CatalogTrainType;
  fromStationId: string;
  toStationId: string;
  originId?: string;
  terminalId?: string;
  viaIds?: string[];
  departure: string;
  arrival: string;
  dayOffset: number;
  service: CatalogTrainService;
  start?: string;
  end?: string;
  weekdays?: number[];
  added?: string[];
  cancelled?: string[];
  fares?: CatalogTrainFare[];
}

export interface CatalogTrainBatchInput {
  version: number;
  ids: string[];
  status?: ConfigStatus;
  pending?: boolean;
  start?: string;
  end?: string;
}

export interface CatalogReservation {
  required?: boolean;
  channels?: string[];
  earliestDays?: number;
  latestDays?: number;
  cutoff?: string;
  realName?: boolean;
  originalDocument?: boolean;
  documents?: string[];
  passport?: boolean;
  onsite?: boolean;
  refund?: string;
  instructions?: string;
}

export interface CatalogTicketBundleItem {
  id: string;
  ticketId: string;
  quantity: number;
}

export interface CatalogTicket {
  id: string;
  name: string;
  componentId?: string;
  category?: string;
  audience?: string;
  unit?: CatalogTicketUnit;
  direction?: CatalogDirection;
  requirement?: CatalogTicketRequirement;
  conditions?: string;
  pricing: CatalogTicketPricing;
  amount?: string;
  percent?: number;
  baseTicketId?: string;
  channel?: CatalogTicketChannel;
  minPeople?: number;
  bundle?: CatalogTicketBundleItem[];
  reservation?: CatalogReservation;
  evidence?: CatalogEvidence;
}

export interface CatalogPolicyCondition {
  id: string;
  kind: CatalogPolicyConditionKind;
  min?: number;
  max?: number;
  includeMin?: boolean;
  includeMax?: boolean;
  description?: string;
}

export interface CatalogPolicy {
  id: string;
  ticketId: string;
  relation: CatalogPolicyRelation;
  benefit?: string;
  conditions: CatalogPolicyCondition[];
  evidence?: CatalogEvidence;
}

export interface CatalogVisit {
  id: string;
  kind: CatalogVisitKind;
  minMinutes?: number;
  standardMinutes?: number;
  maxMinutes?: number;
  preferredTime?: string;
  componentIds?: string[];
  includesQueue?: boolean;
  includesTransport?: boolean;
  included?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogOpening {
  id: string;
  level: CatalogOpeningLevel;
  weekdays?: number[];
  closed?: boolean;
  reason?: string;
  start?: string;
  end?: string;
  nextDay?: boolean;
  stopSales?: string;
  lastEntry?: string;
  targetId?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogSession {
  id: string;
  activity: string;
  start: string;
  end: string;
  nextDay?: boolean;
  location?: string;
  placeId?: string;
  experienceId?: string;
  ticketId?: string;
  weekdays?: number[];
  reservation?: CatalogReservation;
  evidence?: CatalogEvidence;
}

export interface CatalogExperienceInclusion {
  id: string;
  name: string;
  quantity?: string;
  spec?: string;
}

export interface CatalogExperience {
  id: string;
  name: string;
  kind: CatalogExperienceKind;
  componentId?: string;
  ticketId?: string;
  from?: string;
  to?: string;
  via?: string[];
  viaPlaceIds?: string[];
  distanceKm?: string;
  distanceBasis?: CatalogDirection;
  durationMinutes?: number;
  durationBasis?: CatalogDirection;
  surface?: string;
  difficulty?: string;
  audience?: string;
  location?: string;
  restrictions?: string;
  heightMeters?: string;
  lengthMeters?: string;
  weather?: string;
  maintenance?: string;
  price?: string;
  content?: string;
  reservation?: CatalogReservation;
  inclusions?: CatalogExperienceInclusion[];
  evidence?: CatalogEvidence;
}

export interface CatalogObservation {
  id: string;
  year: number;
  start?: string;
  end?: string;
  period?: string;
  evidence?: CatalogEvidence;
}

export interface CatalogAttractionProfile {
  id: string;
  aliases?: string[];
  evidence?: CatalogEvidence;
  areaId?: string;
  reservation?: CatalogReservation;
  referenceTicketId?: string;
  tickets?: CatalogTicket[];
  policies?: CatalogPolicy[];
  visits?: CatalogVisit[];
  queueMinutes?: number;
  transportMinutes?: number;
  openings?: CatalogOpening[];
  sessions?: CatalogSession[];
  experiences?: CatalogExperience[];
  audience?: string;
  intensity?: string;
  accessible?: boolean;
  accessibility?: string;
  surface?: string;
  facilities?: string;
  bestSeason?: string;
  seasonLimits?: string;
  observations?: CatalogObservation[];
}

export type CatalogProfile =
  | CatalogCityProfile
  | CatalogHotelProfile
  | CatalogAttractionProfile
  | CatalogRouteProfile;

export interface CatalogOpeningWindowInfo {
  id: string;
  targetId?: string;
  windows: Array<[number, number]>;
  hasOpenHours: boolean;
}

export interface CatalogItemInfo {
  linkSource?: "routes" | "journeys";
  durationMinutes?: number;
  seatPrice?: string;
  scheduled?: boolean;
  hours?: CatalogOpeningWindowInfo[];
}

export interface CatalogRow<TRecord = unknown, TProfile = CatalogProfile> {
  record: TRecord;
  profile?: TProfile;
  info: CatalogItemInfo;
  warnings: string[];
}

export interface CatalogPage<TRecord = unknown, TProfile = CatalogProfile> {
  version: number;
  page: number;
  pageSize: number;
  total: number;
  list: CatalogRow<TRecord, TProfile>[];
  references: Record<string, string>;
}

export interface CatalogDetailResponse<TRecord = unknown, TProfile = CatalogProfile> {
  version: number;
  item: CatalogRow<TRecord, TProfile>;
  references: Record<string, string>;
}

export interface CatalogCopyResponse<TRecord = unknown> {
  version: number;
  record: TRecord;
}

export interface CatalogListQuery {
  businessUnit: WebsiteBusinessUnit;
  version?: number;
  view?: "options";
  page: number;
  pageSize: number;
  keyword?: string;
  status?: ConfigStatus;
  excludeId?: string;
  cityId?: string;
  type?: CatalogPlaceType;
  chargeable?: "true" | "false";
  fromCityId?: string;
  toCityId?: string;
  fromId?: string;
  toId?: string;
  mode?: CatalogTravelMode | TransportMode;
  linkId?: string;
  day?: string;
  parentId?: string;
  departureFrom?: string;
  departureTo?: string;
  arrivalFrom?: string;
  arrivalTo?: string;
  seat?: string;
  service?: CatalogTrainService;
  sort?: CatalogTrainSort;
  order?: "asc" | "desc";
  quality?: CatalogQualityFilter;
  checkedOn?: string;
}
