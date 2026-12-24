import type {
  CatalogAttractionProfile,
  CatalogCityArrival,
  CatalogCityProfile,
  CatalogCoordinates,
  CatalogDirection,
  CatalogEndpoint,
  CatalogEstimateKind,
  CatalogEvidence,
  CatalogExpenseUnit,
  CatalogExperience,
  CatalogExperienceKind,
  CatalogGateDirection,
  CatalogHotelProfile,
  CatalogJourney,
  CatalogJourneyEstimate,
  CatalogJourneyExpense,
  CatalogJourneyStop,
  CatalogJourneyTransit,
  CatalogObservation,
  CatalogOpening,
  CatalogOpeningLevel,
  CatalogOpeningWindowInfo,
  CatalogPlace,
  CatalogPlaceType,
  CatalogPolicy,
  CatalogPolicyCondition,
  CatalogPolicyConditionKind,
  CatalogPolicyRelation,
  CatalogProfile,
  CatalogQualityFilter,
  CatalogReservation,
  CatalogRouteProfile,
  CatalogSession,
  CatalogStopKind,
  CatalogTicket,
  CatalogTicketChannel,
  CatalogTicketPricing,
  CatalogTicketRequirement,
  CatalogTicketUnit,
  CatalogTrain,
  CatalogTrainFare,
  CatalogTrainService,
  CatalogTrainSort,
  CatalogTrainType,
  CatalogTravelMode,
  CatalogVisit,
  CatalogVisitKind,
} from "@/types/website-catalog";

export const CATALOG_GROUPS = ["cities", "hotels", "attractions", "routes", "places", "journeys", "trains"] as const;
export const CATALOG_AREA_PLACE_TYPES: readonly CatalogPlaceType[] = ["area", "center", "town", "village"];
export const CATALOG_HUB_PLACE_TYPES: readonly CatalogPlaceType[] = ["airport", "station", "bus_station", "pier"];
export const CATALOG_PLACE_TYPES: readonly CatalogPlaceType[] = [
  "airport", "station", "bus_station", "pier", "center", "area",
  "town", "village", "gate", "meeting", "parking", "other",
];
export const CATALOG_GATE_DIRECTIONS: readonly CatalogGateDirection[] = ["in", "out", "both"];
export const CATALOG_TRAVEL_MODES: readonly CatalogTravelMode[] = [
  "private_vehicle", "taxi", "bus", "shuttle", "walk", "rail", "flight", "other",
];
export const CATALOG_ESTIMATE_KINDS: readonly CatalogEstimateKind[] = ["map", "experience", "peak", "buffer"];
export const CATALOG_EXPENSE_UNITS: readonly CatalogExpenseUnit[] = ["vehicle", "person", "time"];
export const CATALOG_STOP_KINDS: readonly CatalogStopKind[] = ["board", "alight", "transfer", "stop"];
export const CATALOG_TRAIN_TYPES: readonly CatalogTrainType[] = ["hsr", "emu", "intercity", "other"];
export const CATALOG_TRAIN_SERVICES: readonly CatalogTrainService[] = ["normal", "suspended", "unknown"];
export const CATALOG_TRAIN_SORTS: readonly CatalogTrainSort[] = ["departure", "arrival", "duration", "price"];
export const CATALOG_QUALITY_FILTERS: readonly CatalogQualityFilter[] = ["missing", "expired", "pending"];
export const CATALOG_TICKET_PRICINGS: readonly CatalogTicketPricing[] = ["fixed", "percent", "free", "unknown"];
export const CATALOG_TICKET_UNITS: readonly CatalogTicketUnit[] = ["person", "time", "group", "vehicle"];
export const CATALOG_DIRECTIONS: readonly CatalogDirection[] = ["one_way", "round_trip", "full"];
export const CATALOG_TICKET_REQUIREMENTS: readonly CatalogTicketRequirement[] = [
  "required", "conditional", "recommended", "optional",
];
export const CATALOG_TICKET_CHANNELS: readonly CatalogTicketChannel[] = ["listed", "online", "onsite", "group"];
export const CATALOG_POLICY_RELATIONS: readonly CatalogPolicyRelation[] = ["all", "any"];
export const CATALOG_POLICY_CONDITION_KINDS: readonly CatalogPolicyConditionKind[] = [
  "age", "height_cm", "identity", "document", "other",
];
export const CATALOG_VISIT_KINDS: readonly CatalogVisitKind[] = ["basic", "recommended", "extra"];
export const CATALOG_OPENING_LEVELS: readonly CatalogOpeningLevel[] = ["weekly", "season", "date"];
export const CATALOG_EXPERIENCE_KINDS: readonly CatalogExperienceKind[] = [
  "transport", "hike", "experience", "show", "facility", "service",
];
export const CATALOG_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const CATALOG_COORDINATE_SYSTEMS = ["GCJ-02", "WGS-84", "BD-09", "CGCS2000"] as const;

export function beijingToday(): string {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
}

export function cleanString(value: string | null | undefined): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function cleanPositiveInt(value: number | null | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return undefined;
  return value;
}

export function cleanNonNegativeInt(value: number | null | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return undefined;
  return value;
}

export function cleanNumber(value: number | null | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  return value;
}

export function cleanBoolean(value: boolean | null | undefined): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function cleanStringList(values: readonly string[] | null | undefined): string[] | undefined {
  if (!Array.isArray(values)) return undefined;
  const list = values.map((item) => item.trim()).filter(Boolean);
  return list.length ? list : undefined;
}

export function cleanUniqueStringList(values: readonly string[] | null | undefined): string[] | undefined {
  if (!Array.isArray(values)) return undefined;
  const list = [...new Set(values.map((item) => item.trim()).filter(Boolean))];
  return list.length ? list : undefined;
}

export function cleanUniqueIntList(values: readonly number[] | null | undefined): number[] | undefined {
  if (!Array.isArray(values)) return undefined;
  const list = [...new Set(values.filter((item) => Number.isInteger(item)))];
  return list.length ? list : undefined;
}

export function cleanDecimalString(value: string | null | undefined): string | undefined {
  return cleanString(value);
}

export function cleanEvidence(value: CatalogEvidence | null | undefined): CatalogEvidence | undefined {
  if (!value) return undefined;
  const result: CatalogEvidence = {};
  const source = cleanString(value.source);
  const sourceUrl = cleanString(value.sourceUrl);
  const checkedOn = cleanString(value.checkedOn);
  const validFrom = cleanString(value.validFrom);
  const validTo = cleanString(value.validTo);
  const pending = cleanBoolean(value.pending);
  const notes = cleanString(value.notes);
  if (source !== undefined) result.source = source;
  if (sourceUrl !== undefined) result.sourceUrl = sourceUrl;
  if (checkedOn !== undefined) result.checkedOn = checkedOn;
  if (validFrom !== undefined) result.validFrom = validFrom;
  if (validTo !== undefined) result.validTo = validTo;
  if (pending !== undefined) result.pending = pending;
  if (notes !== undefined) result.notes = notes;
  return Object.keys(result).length ? result : undefined;
}

export function cleanReservation(value: CatalogReservation | null | undefined): CatalogReservation | undefined {
  if (!value) return undefined;
  const result: CatalogReservation = {};
  const required = cleanBoolean(value.required);
  const channels = cleanStringList(value.channels);
  const earliestDays = cleanNonNegativeInt(value.earliestDays);
  const latestDays = cleanNonNegativeInt(value.latestDays);
  const cutoff = cleanString(value.cutoff);
  const realName = cleanBoolean(value.realName);
  const originalDocument = cleanBoolean(value.originalDocument);
  const documents = cleanStringList(value.documents);
  const passport = cleanBoolean(value.passport);
  const onsite = cleanBoolean(value.onsite);
  const refund = cleanString(value.refund);
  const instructions = cleanString(value.instructions);
  if (required !== undefined) result.required = required;
  if (channels !== undefined) result.channels = channels;
  if (earliestDays !== undefined) result.earliestDays = earliestDays;
  if (latestDays !== undefined) result.latestDays = latestDays;
  if (cutoff !== undefined) result.cutoff = cutoff;
  if (realName !== undefined) result.realName = realName;
  if (originalDocument !== undefined) result.originalDocument = originalDocument;
  if (documents !== undefined) result.documents = documents;
  if (passport !== undefined) result.passport = passport;
  if (onsite !== undefined) result.onsite = onsite;
  if (refund !== undefined) result.refund = refund;
  if (instructions !== undefined) result.instructions = instructions;
  return Object.keys(result).length ? result : undefined;
}

export function cleanCoordinates(value: Partial<CatalogCoordinates> | null | undefined): CatalogCoordinates | undefined {
  if (!value) return undefined;
  const lng = cleanNumber(value.lng);
  const lat = cleanNumber(value.lat);
  const system = cleanString(value.system);
  if (lng === undefined && lat === undefined && system === undefined) return undefined;
  return { lng: lng as number, lat: lat as number, system: system ?? "" };
}

export function cleanPlaceRecord(draft: Partial<CatalogPlace> & Pick<CatalogPlace, "id" | "status" | "cityId" | "type" | "nameZh" | "nameEn">): CatalogPlace {
  const result: CatalogPlace = {
    id: draft.id,
    status: draft.status,
    cityId: draft.cityId,
    type: draft.type,
    nameZh: draft.nameZh.trim(),
    nameEn: draft.nameEn.trim(),
  };
  const aliases = cleanStringList(draft.aliases);
  const evidence = cleanEvidence(draft.evidence);
  const parentId = cleanString(draft.parentId);
  const address = cleanString(draft.address);
  const mapSource = cleanString(draft.mapSource);
  const mapUrl = cleanString(draft.mapUrl);
  const mapId = cleanString(draft.mapId);
  const coordinates = cleanCoordinates(draft.coordinates);
  const pickup = cleanString(draft.pickup);
  const advanceMinutes = cleanPositiveInt(draft.advanceMinutes);
  const waitMinutes = cleanPositiveInt(draft.waitMinutes);
  const parking = cleanString(draft.parking);
  const walkMinutes = cleanPositiveInt(draft.walkMinutes);
  const features = cleanString(draft.features);
  const dining = cleanString(draft.dining);
  const access = cleanString(draft.access);
  const lodging = cleanString(draft.lodging);
  const attractionId = cleanString(draft.attractionId);
  if (aliases) result.aliases = aliases;
  if (evidence) result.evidence = evidence;
  if (parentId) result.parentId = parentId;
  if (address) result.address = address;
  if (mapSource) result.mapSource = mapSource;
  if (mapUrl) result.mapUrl = mapUrl;
  if (mapId) result.mapId = mapId;
  if (coordinates) result.coordinates = coordinates;
  if (pickup) result.pickup = pickup;
  if (advanceMinutes !== undefined) result.advanceMinutes = advanceMinutes;
  if (waitMinutes !== undefined) result.waitMinutes = waitMinutes;
  if (parking) result.parking = parking;
  if (walkMinutes !== undefined) result.walkMinutes = walkMinutes;
  if (features) result.features = features;
  if (dining) result.dining = dining;
  if (access) result.access = access;
  if (lodging) result.lodging = lodging;
  if (attractionId) {
    result.attractionId = attractionId;
    if (draft.gateDirection) result.gateDirection = draft.gateDirection;
    const recommended = cleanBoolean(draft.recommended);
    if (recommended !== undefined) result.recommended = recommended;
  }
  return result;
}

export function cleanEndpoint(endpoint: { cityId: string; kind: "city" | "place" | "attraction" | "hotel"; id?: string | null }): CatalogEndpoint {
  if (endpoint.kind === "city") return { cityId: endpoint.cityId, kind: "city" };
  return { cityId: endpoint.cityId, kind: endpoint.kind, id: (endpoint.id ?? "").trim() };
}

export function cleanJourneyRecord(draft: CatalogJourney): CatalogJourney {
  const result: CatalogJourney = {
    id: draft.id,
    status: draft.status,
    nameZh: draft.nameZh.trim(),
    from: cleanEndpoint(draft.from),
    to: cleanEndpoint(draft.to),
    mode: draft.mode,
  };
  const nameEn = cleanString(draft.nameEn);
  const routeId = cleanString(draft.routeId);
  const distanceKm = cleanDecimalString(draft.distanceKm);
  const roads = cleanStringList(draft.roads);
  const vehicleTypes = cleanStringList(draft.vehicleTypes);
  const restrictions = cleanString(draft.restrictions);
  const evidence = cleanEvidence(draft.evidence);
  if (nameEn) result.nameEn = nameEn;
  if (routeId) result.routeId = routeId;
  if (distanceKm) result.distanceKm = distanceKm;
  if (roads) result.roads = roads;
  if (vehicleTypes) result.vehicleTypes = vehicleTypes;
  if (restrictions) result.restrictions = restrictions;
  if (evidence) result.evidence = evidence;

  if (draft.estimates?.length) {
    result.estimates = draft.estimates.map((row): CatalogJourneyEstimate => {
      const item: CatalogJourneyEstimate = {
        id: row.id,
        kind: row.kind,
        minMinutes: row.minMinutes,
      };
      const maxMinutes = cleanPositiveInt(row.maxMinutes);
      const vehicleType = cleanString(row.vehicleType);
      const conditions = cleanString(row.conditions);
      const rowEvidence = cleanEvidence(row.evidence);
      if (maxMinutes !== undefined) item.maxMinutes = maxMinutes;
      if (vehicleType) item.vehicleType = vehicleType;
      if (conditions) item.conditions = conditions;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.expenses?.length) {
    result.expenses = draft.expenses.map((row): CatalogJourneyExpense => {
      const item: CatalogJourneyExpense = {
        id: row.id,
        mode: row.mode,
        unit: row.unit,
      };
      const amount = cleanDecimalString(row.amount);
      const min = cleanDecimalString(row.min);
      const max = cleanDecimalString(row.max);
      const conditions = cleanString(row.conditions);
      const rowEvidence = cleanEvidence(row.evidence);
      if (amount !== undefined) item.amount = amount;
      if (min !== undefined) item.min = min;
      if (max !== undefined) item.max = max;
      if (conditions) item.conditions = conditions;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.stops?.length) {
    result.stops = draft.stops.map((row): CatalogJourneyStop => {
      const item: CatalogJourneyStop = { id: row.id, kind: row.kind };
      const placeId = cleanString(row.placeId);
      const label = cleanString(row.label);
      const walkMinutes = cleanPositiveInt(row.walkMinutes);
      const rowEvidence = cleanEvidence(row.evidence);
      if (placeId) item.placeId = placeId;
      if (label) item.label = label;
      if (walkMinutes !== undefined) item.walkMinutes = walkMinutes;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.transit && cleanString(draft.transit.line)) {
    const transit: CatalogJourneyTransit = { line: draft.transit.line.trim() };
    const first = cleanString(draft.transit.first);
    const last = cleanString(draft.transit.last);
    const nextDay = cleanBoolean(draft.transit.nextDay);
    const intervalMinutes = cleanPositiveInt(draft.transit.intervalMinutes);
    const dispatch = cleanString(draft.transit.dispatch);
    if (first) transit.first = first;
    if (last) transit.last = last;
    if (nextDay !== undefined) transit.nextDay = nextDay;
    if (intervalMinutes !== undefined) transit.intervalMinutes = intervalMinutes;
    if (dispatch) transit.dispatch = dispatch;
    result.transit = transit;
  }

  return result;
}

export function cleanTrainRecord(draft: CatalogTrain): CatalogTrain {
  const result: CatalogTrain = {
    id: draft.id,
    status: draft.status,
    linkId: draft.linkId,
    number: draft.number.trim().toUpperCase(),
    type: draft.type,
    fromStationId: draft.fromStationId,
    toStationId: draft.toStationId,
    departure: draft.departure.trim(),
    arrival: draft.arrival.trim(),
    dayOffset: Number.isInteger(draft.dayOffset) ? draft.dayOffset : 0,
    service: draft.service,
  };
  const originId = cleanString(draft.originId);
  const terminalId = cleanString(draft.terminalId);
  const viaIds = cleanUniqueStringList(draft.viaIds);
  const start = cleanString(draft.start);
  const end = cleanString(draft.end);
  const weekdays = cleanUniqueIntList(draft.weekdays);
  const added = cleanUniqueStringList(draft.added);
  const cancelled = cleanUniqueStringList(draft.cancelled);
  const evidence = cleanEvidence(draft.evidence);
  if (originId) result.originId = originId;
  if (terminalId) result.terminalId = terminalId;
  if (viaIds) result.viaIds = viaIds;
  if (start) result.start = start;
  if (end) result.end = end;
  if (weekdays) result.weekdays = weekdays;
  if (added) result.added = added;
  if (cancelled) result.cancelled = cancelled;
  if (evidence) result.evidence = evidence;
  if (draft.fares?.length) {
    result.fares = draft.fares.map((fare): CatalogTrainFare => {
      const item: CatalogTrainFare = { id: fare.id, seat: fare.seat.trim() };
      const price = cleanDecimalString(fare.price);
      const fareEvidence = cleanEvidence(fare.evidence);
      if (price !== undefined) item.price = price;
      if (fareEvidence) item.evidence = fareEvidence;
      return item;
    });
  }
  return result;
}

export function cleanCityProfile(id: string, draft?: Partial<CatalogCityProfile>): CatalogCityProfile {
  const result: CatalogCityProfile = { id };
  if (!draft) return result;
  const aliases = cleanStringList(draft.aliases);
  const evidence = cleanEvidence(draft.evidence);
  const overview = cleanString(draft.overview);
  const minDays = cleanPositiveInt(draft.minDays);
  const recommendedDays = cleanPositiveInt(draft.recommendedDays);
  const maxDays = cleanPositiveInt(draft.maxDays);
  const bestMonths = cleanUniqueIntList(draft.bestMonths);
  const areaIds = cleanUniqueStringList(draft.areaIds);
  const tips = cleanString(draft.tips);
  const lodging = cleanString(draft.lodging);
  if (aliases) result.aliases = aliases;
  if (evidence) result.evidence = evidence;
  if (overview) result.overview = overview;
  if (minDays !== undefined) result.minDays = minDays;
  if (recommendedDays !== undefined) result.recommendedDays = recommendedDays;
  if (maxDays !== undefined) result.maxDays = maxDays;
  if (bestMonths) result.bestMonths = bestMonths;
  if (areaIds) result.areaIds = areaIds;
  if (tips) result.tips = tips;
  if (lodging) result.lodging = lodging;
  if (draft.arrivals?.length) {
    result.arrivals = draft.arrivals.map((row): CatalogCityArrival => {
      const item: CatalogCityArrival = { id: row.id, hubId: row.hubId };
      const journeyId = cleanString(row.journeyId);
      const advice = cleanString(row.advice);
      const rowEvidence = cleanEvidence(row.evidence);
      if (journeyId) item.journeyId = journeyId;
      if (advice) item.advice = advice;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }
  return result;
}

export function cleanHotelProfile(id: string, draft?: Partial<CatalogHotelProfile>): CatalogHotelProfile {
  const result: CatalogHotelProfile = { id };
  if (!draft) return result;
  const aliases = cleanStringList(draft.aliases);
  const evidence = cleanEvidence(draft.evidence);
  const areaId = cleanString(draft.areaId);
  const grade = cleanString(draft.grade);
  const lodgingType = cleanString(draft.lodgingType);
  const assessment = cleanString(draft.assessment);
  const directAccess = cleanBoolean(draft.directAccess);
  const vehicleTypes = cleanStringList(draft.vehicleTypes);
  const parkingAvailable = cleanBoolean(draft.parkingAvailable);
  const parking = cleanString(draft.parking);
  const dropOffId = cleanString(draft.dropOffId);
  const walkMeters = cleanPositiveInt(draft.walkMeters);
  const walkMinutes = cleanPositiveInt(draft.walkMinutes);
  const transfer = cleanString(draft.transfer);
  const breakfast = cleanBoolean(draft.breakfast);
  const rateIncludesBreakfast = cleanBoolean(draft.rateIncludesBreakfast);
  const meals = cleanBoolean(draft.meals);
  const advanceBooking = cleanBoolean(draft.advanceBooking);
  const hotWater = cleanBoolean(draft.hotWater);
  const power = cleanString(draft.power);
  const hygiene = cleanString(draft.hygiene);
  const soundproofing = cleanString(draft.soundproofing);
  if (aliases) result.aliases = aliases;
  if (evidence) result.evidence = evidence;
  if (areaId) result.areaId = areaId;
  if (grade) result.grade = grade;
  if (lodgingType) result.lodgingType = lodgingType;
  if (assessment) result.assessment = assessment;
  if (directAccess !== undefined) result.directAccess = directAccess;
  if (vehicleTypes) result.vehicleTypes = vehicleTypes;
  if (parkingAvailable !== undefined) result.parkingAvailable = parkingAvailable;
  if (parking) result.parking = parking;
  if (dropOffId) result.dropOffId = dropOffId;
  if (walkMeters !== undefined) result.walkMeters = walkMeters;
  if (walkMinutes !== undefined) result.walkMinutes = walkMinutes;
  if (transfer) result.transfer = transfer;
  if (breakfast !== undefined) result.breakfast = breakfast;
  if (rateIncludesBreakfast !== undefined) result.rateIncludesBreakfast = rateIncludesBreakfast;
  if (meals !== undefined) result.meals = meals;
  if (advanceBooking !== undefined) result.advanceBooking = advanceBooking;
  if (hotWater !== undefined) result.hotWater = hotWater;
  if (power) result.power = power;
  if (hygiene) result.hygiene = hygiene;
  if (soundproofing) result.soundproofing = soundproofing;
  return result;
}

export function cleanRouteProfile(id: string, draft?: Partial<CatalogRouteProfile>): CatalogRouteProfile {
  const result: CatalogRouteProfile = { id };
  const evidence = cleanEvidence(draft?.evidence);
  if (evidence) result.evidence = evidence;
  return result;
}

export function cleanAttractionProfile(id: string, draft?: Partial<CatalogAttractionProfile>): CatalogAttractionProfile {
  const result: CatalogAttractionProfile = { id };
  if (!draft) return result;
  const aliases = cleanStringList(draft.aliases);
  const evidence = cleanEvidence(draft.evidence);
  const areaId = cleanString(draft.areaId);
  const reservation = cleanReservation(draft.reservation);
  const queueMinutes = cleanPositiveInt(draft.queueMinutes);
  const transportMinutes = cleanPositiveInt(draft.transportMinutes);
  const audience = cleanString(draft.audience);
  const intensity = cleanString(draft.intensity);
  const accessible = cleanBoolean(draft.accessible);
  const accessibility = cleanString(draft.accessibility);
  const surface = cleanString(draft.surface);
  const facilities = cleanString(draft.facilities);
  const bestSeason = cleanString(draft.bestSeason);
  const seasonLimits = cleanString(draft.seasonLimits);
  if (aliases) result.aliases = aliases;
  if (evidence) result.evidence = evidence;
  if (areaId) result.areaId = areaId;
  if (reservation) result.reservation = reservation;
  if (queueMinutes !== undefined) result.queueMinutes = queueMinutes;
  if (transportMinutes !== undefined) result.transportMinutes = transportMinutes;
  if (audience) result.audience = audience;
  if (intensity) result.intensity = intensity;
  if (accessible !== undefined) result.accessible = accessible;
  if (accessibility) result.accessibility = accessibility;
  if (surface) result.surface = surface;
  if (facilities) result.facilities = facilities;
  if (bestSeason) result.bestSeason = bestSeason;
  if (seasonLimits) result.seasonLimits = seasonLimits;

  const referenceTicketId = cleanString(draft.referenceTicketId);
  if (referenceTicketId) result.referenceTicketId = referenceTicketId;
  if (draft.tickets?.length) {
    result.tickets = draft.tickets.map((row): CatalogTicket => {
      const item: CatalogTicket = { id: row.id, name: row.name.trim(), pricing: row.pricing };
      const componentId = cleanString(row.componentId);
      const category = cleanString(row.category);
      const audienceText = cleanString(row.audience);
      const conditions = cleanString(row.conditions);
      const amount = row.pricing === "fixed" ? cleanDecimalString(row.amount) : undefined;
      const percent = row.pricing === "percent" ? cleanNumber(row.percent) : undefined;
      const baseTicketId = row.pricing === "percent" ? cleanString(row.baseTicketId) : undefined;
      const minPeople = cleanPositiveInt(row.minPeople);
      const rowReservation = cleanReservation(row.reservation);
      const rowEvidence = cleanEvidence(row.evidence);
      if (componentId) item.componentId = componentId;
      if (category) item.category = category;
      if (audienceText) item.audience = audienceText;
      if (row.unit) item.unit = row.unit;
      if (row.direction) item.direction = row.direction;
      if (row.requirement) item.requirement = row.requirement;
      if (conditions) item.conditions = conditions;
      if (amount !== undefined) item.amount = amount;
      if (percent !== undefined) item.percent = percent;
      if (baseTicketId) item.baseTicketId = baseTicketId;
      if (row.channel) item.channel = row.channel;
      if (minPeople !== undefined) item.minPeople = minPeople;
      if (row.bundle?.length) {
        item.bundle = row.bundle.map((part) => ({
          id: part.id,
          ticketId: part.ticketId,
          quantity: part.quantity,
        }));
      }
      if (rowReservation) item.reservation = rowReservation;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.policies?.length) {
    result.policies = draft.policies.map((row): CatalogPolicy => {
      const item: CatalogPolicy = {
        id: row.id,
        ticketId: row.ticketId,
        relation: row.relation,
        conditions: row.conditions.map((cond): CatalogPolicyCondition => {
          const entry: CatalogPolicyCondition = { id: cond.id, kind: cond.kind };
          const min = cleanNumber(cond.min);
          const max = cleanNumber(cond.max);
          const includeMin = cleanBoolean(cond.includeMin);
          const includeMax = cleanBoolean(cond.includeMax);
          const description = cleanString(cond.description);
          if (min !== undefined) entry.min = min;
          if (max !== undefined) entry.max = max;
          if (includeMin !== undefined) entry.includeMin = includeMin;
          if (includeMax !== undefined) entry.includeMax = includeMax;
          if (description) entry.description = description;
          return entry;
        }),
      };
      const benefit = cleanString(row.benefit);
      const rowEvidence = cleanEvidence(row.evidence);
      if (benefit) item.benefit = benefit;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.visits?.length) {
    result.visits = draft.visits.map((row): CatalogVisit => {
      const item: CatalogVisit = { id: row.id, kind: row.kind };
      const minMinutes = cleanPositiveInt(row.minMinutes);
      const standardMinutes = cleanPositiveInt(row.standardMinutes);
      const maxMinutes = cleanPositiveInt(row.maxMinutes);
      const preferredTime = cleanString(row.preferredTime);
      const componentIds = cleanUniqueStringList(row.componentIds);
      const includesQueue = cleanBoolean(row.includesQueue);
      const includesTransport = cleanBoolean(row.includesTransport);
      const included = cleanString(row.included);
      const rowEvidence = cleanEvidence(row.evidence);
      if (minMinutes !== undefined) item.minMinutes = minMinutes;
      if (standardMinutes !== undefined) item.standardMinutes = standardMinutes;
      if (maxMinutes !== undefined) item.maxMinutes = maxMinutes;
      if (preferredTime) item.preferredTime = preferredTime;
      if (componentIds) item.componentIds = componentIds;
      if (includesQueue !== undefined) item.includesQueue = includesQueue;
      if (includesTransport !== undefined) item.includesTransport = includesTransport;
      if (included) item.included = included;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.openings?.length) {
    result.openings = draft.openings.map((row): CatalogOpening => {
      const item: CatalogOpening = { id: row.id, level: row.level };
      const weekdays = cleanUniqueIntList(row.weekdays);
      const closed = cleanBoolean(row.closed);
      const reason = cleanString(row.reason);
      const start = cleanString(row.start);
      const end = cleanString(row.end);
      const nextDay = cleanBoolean(row.nextDay);
      const stopSales = cleanString(row.stopSales);
      const lastEntry = cleanString(row.lastEntry);
      const targetId = cleanString(row.targetId);
      const rowEvidence = cleanEvidence(row.evidence);
      if (weekdays) item.weekdays = weekdays;
      if (closed !== undefined) item.closed = closed;
      if (reason) item.reason = reason;
      if (start) item.start = start;
      if (end) item.end = end;
      if (nextDay !== undefined) item.nextDay = nextDay;
      if (stopSales) item.stopSales = stopSales;
      if (lastEntry) item.lastEntry = lastEntry;
      if (targetId) item.targetId = targetId;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.sessions?.length) {
    result.sessions = draft.sessions.map((row): CatalogSession => {
      const item: CatalogSession = {
        id: row.id,
        activity: row.activity.trim(),
        start: row.start.trim(),
        end: row.end.trim(),
      };
      const nextDay = cleanBoolean(row.nextDay);
      const location = cleanString(row.location);
      const placeId = cleanString(row.placeId);
      const experienceId = cleanString(row.experienceId);
      const ticketId = cleanString(row.ticketId);
      const weekdays = cleanUniqueIntList(row.weekdays);
      const rowReservation = cleanReservation(row.reservation);
      const rowEvidence = cleanEvidence(row.evidence);
      if (nextDay !== undefined) item.nextDay = nextDay;
      if (location) item.location = location;
      if (placeId) item.placeId = placeId;
      if (experienceId) item.experienceId = experienceId;
      if (ticketId) item.ticketId = ticketId;
      if (weekdays) item.weekdays = weekdays;
      if (rowReservation) item.reservation = rowReservation;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.experiences?.length) {
    result.experiences = draft.experiences.map((row): CatalogExperience => {
      const item: CatalogExperience = { id: row.id, name: row.name.trim(), kind: row.kind };
      const componentId = cleanString(row.componentId);
      const ticketId = cleanString(row.ticketId);
      const from = cleanString(row.from);
      const to = cleanString(row.to);
      const via = cleanStringList(row.via);
      const viaPlaceIds = cleanUniqueStringList(row.viaPlaceIds);
      const distanceKm = cleanDecimalString(row.distanceKm);
      const durationMinutes = cleanPositiveInt(row.durationMinutes);
      const surfaceText = cleanString(row.surface);
      const difficulty = cleanString(row.difficulty);
      const audienceText = cleanString(row.audience);
      const location = cleanString(row.location);
      const restrictions = cleanString(row.restrictions);
      const heightMeters = cleanDecimalString(row.heightMeters);
      const lengthMeters = cleanDecimalString(row.lengthMeters);
      const weather = cleanString(row.weather);
      const maintenance = cleanString(row.maintenance);
      const price = cleanDecimalString(row.price);
      const content = cleanString(row.content);
      const rowReservation = cleanReservation(row.reservation);
      const rowEvidence = cleanEvidence(row.evidence);
      if (componentId) item.componentId = componentId;
      if (ticketId) item.ticketId = ticketId;
      if (from) item.from = from;
      if (to) item.to = to;
      if (via) item.via = via;
      if (viaPlaceIds) item.viaPlaceIds = viaPlaceIds;
      if (distanceKm) item.distanceKm = distanceKm;
      if (row.distanceBasis) item.distanceBasis = row.distanceBasis;
      if (durationMinutes !== undefined) item.durationMinutes = durationMinutes;
      if (row.durationBasis) item.durationBasis = row.durationBasis;
      if (surfaceText) item.surface = surfaceText;
      if (difficulty) item.difficulty = difficulty;
      if (audienceText) item.audience = audienceText;
      if (location) item.location = location;
      if (restrictions) item.restrictions = restrictions;
      if (heightMeters) item.heightMeters = heightMeters;
      if (lengthMeters) item.lengthMeters = lengthMeters;
      if (weather) item.weather = weather;
      if (maintenance) item.maintenance = maintenance;
      if (price !== undefined) item.price = price;
      if (content) item.content = content;
      if (rowReservation) item.reservation = rowReservation;
      if (row.inclusions?.length) {
        item.inclusions = row.inclusions.map((inc) => {
          const entry: { id: string; name: string; quantity?: string; spec?: string } = {
            id: inc.id,
            name: inc.name.trim(),
          };
          const quantity = cleanDecimalString(inc.quantity);
          const spec = cleanString(inc.spec);
          if (quantity !== undefined) entry.quantity = quantity;
          if (spec) entry.spec = spec;
          return entry;
        });
      }
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  if (draft.observations?.length) {
    result.observations = draft.observations.map((row): CatalogObservation => {
      const item: CatalogObservation = { id: row.id, year: row.year };
      const start = cleanString(row.start);
      const end = cleanString(row.end);
      const period = cleanString(row.period);
      const rowEvidence = cleanEvidence(row.evidence);
      if (start) item.start = start;
      if (end) item.end = end;
      if (period) item.period = period;
      if (rowEvidence) item.evidence = rowEvidence;
      return item;
    });
  }

  return result;
}

export function hasProfileContent(profile: CatalogProfile): boolean {
  return Object.keys(profile).some((key) => key !== "id");
}

/**
 * 省略 profile 保留旧补充资料；原先有补充资料且用户清空时返回仅含 id 的对象以显式清空。
 */
export function buildProfilePayload<T extends CatalogProfile>(cleaned: T, hadProfile: boolean): T | undefined {
  if (hasProfileContent(cleaned)) return cleaned;
  return hadProfile ? ({ id: cleaned.id } as T) : undefined;
}

export function computeTrainDuration(departure: string, arrival: string, dayOffset = 0): number | null {
  if (!/^\d{2}:\d{2}$/.test(departure) || !/^\d{2}:\d{2}$/.test(arrival)) return null;
  const dep = Number(departure.slice(0, 2)) * 60 + Number(departure.slice(3, 5));
  const arr = Number(arrival.slice(0, 2)) * 60 + Number(arrival.slice(3, 5));
  return dayOffset * 1440 + arr - dep;
}

export function formatMinuteClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1440, totalMinutes));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function formatOpeningWindowRanges(entry: CatalogOpeningWindowInfo, closedLabel: string, closedOnlyLabel: string): string {
  if (!entry.windows.length) return closedLabel;
  const ranges = entry.windows.map(([start, end]) => `${formatMinuteClock(start)}–${formatMinuteClock(end)}`).join(", ");
  return entry.hasOpenHours ? ranges : `${ranges} (${closedOnlyLabel})`;
}

export function formatEndpointSummary(
  endpoint: CatalogEndpoint,
  references: Record<string, string>,
  cityScopeLabel: string,
): string {
  const cityName = references[endpoint.cityId] ?? endpoint.cityId;
  if (endpoint.kind === "city") return `${cityName} (${cityScopeLabel})`;
  const targetName = references[endpoint.id] ?? endpoint.id;
  return `${cityName} / ${targetName}`;
}
