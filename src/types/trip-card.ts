import type { PageResult } from "@/types/common";
import type { FeeState } from "@/types/website";

export type TripCardStatus = "waiting" | "draft" | "published" | "revoked" | "expired";
export type TripCardLodging = "none" | "self" | "arranged";
export type TripCardHotelChoice = "candidate" | "stay";
export type TripCardEventKind = "visit" | "meal" | "transport" | "service";
export type TripCardAirportMode = "pickup" | "dropoff" | "both" | "";

export interface TripCardGuest {
  id: string;
  name: string;
}

export interface TripCardCity {
  id: string;
  name: string;
  intro: string;
  seasonal: string;
  outfit: string;
}

export interface TripCardHotel {
  id: string;
  name: string;
  address: string;
  choice: TripCardHotelChoice;
  guestIds: string[];
}

export interface TripCardEvent {
  id: string;
  kind: TripCardEventKind;
  name: string;
  detail: string;
  address: string;
  time: string;
  number: string;
  feeState: FeeState;
  airport: TripCardAirportMode;
}

export interface TripCardForecast {
  cityId: string;
  text: string;
  updatedAt: string;
}

export interface TripCardDay {
  id: string;
  date: string | null;
  cityIds: string[];
  meetingTime: string;
  meetingPoint: string;
  highlight: string;
  tips: string;
  lodging: TripCardLodging;
  hotels: TripCardHotel[];
  events: TripCardEvent[];
  forecasts: TripCardForecast[];
}

export interface TripCardDraft {
  title: string;
  summary: string;
  help: string;
  contact: string;
  emergency: string;
  guests: TripCardGuest[];
  cities: TripCardCity[];
  days: TripCardDay[];
}

export interface TripCardIssue {
  field: string;
  message: string;
  dayNumber?: number;
  date?: string | null;
}

export interface TripCardListItem {
  id: string;
  inquiryId: string | null;
  inquiryCode: string | null;
  cardCode: string;
  customerName: string;
  itineraryId: string | null;
  itineraryTitle: string;
  route: string[];
  duration: number;
  pax: number | null;
  startDate: string | null;
  endDate: string | null;
  ownerId: string;
  owner: string | null;
  operatorId: string | null;
  operator: string | null;
  confirmedAt: string;
  confirmedBy: string;
  version: number;
  publishedVersion: number | null;
  publishedAt: string | null;
  status: TripCardStatus;
  publishing: boolean;
  failure: string | null;
  live: boolean;
}

export type CardImageChange =
  | { action: "upload"; targetId: string; file: File }
  | { action: "reset"; targetId: string }
  | { action: "sync" };

export interface TripCardDetail extends TripCardListItem {
  draft: TripCardDraft;
  images: Record<string, string>;
  customCityIds: string[];
  customVisitIds: string[];
  issues: TripCardIssue[];
  link: string | null;
  qr: string | null;
}

export interface TripCardListQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: TripCardStatus | "";
  from?: string;
  to?: string;
  ownerId?: string;
  operatorId?: string;
}

export type TripCardListPage = PageResult<TripCardListItem>;

export interface TripCardGenerateInput {
  version: number;
  cityId?: string;
  dayNumber?: number;
}

export interface TripCardGenerateResult {
  title?: string;
  summary?: string;
  cities: Array<{
    id: string;
    intro: string;
    seasonal: string;
    outfit: string;
  }>;
  days: Array<{
    dayNumber: number;
    highlight: string;
    tips: string;
  }>;
}

export interface GuestHotel {
  name: string;
  address: string;
}

export interface GuestPersonalDay {
  date: string | null;
  cityIds: string[];
  meetingTime: string;
  meetingPoint: string;
  highlight: string;
  tips: string;
  lodging: TripCardLodging;
  events: TripCardEvent[];
  forecasts: TripCardForecast[];
  hotel: GuestHotel | null;
}

export interface GuestPersonalContent {
  title: string;
  summary: string;
  help: string;
  contact: string;
  emergency: string;
  cities: TripCardCity[];
  days: GuestPersonalDay[];
}

export interface GuestTripData {
  session: string;
  guestName: string;
  updatedAt: string;
  images: Record<string, string>;
  zh: GuestPersonalContent;
  en: GuestPersonalContent;
}

export interface CardOption {
  id: string;
  name: string;
}

export interface ManualCardOptions {
  ownerId: string | null;
  coordinators: CardOption[];
  cities: CardOption[];
}

export interface ManualCardResources {
  attractions: CardOption[];
  hotels: CardOption[];
}

export interface ManualCardInput {
  requestId: string;
  customerName: string;
  title: string;
  startDate: string;
  pax: number;
  ownerId: string;
  operatorId?: string;
  days: {
    cities: { id: string | null; name: string }[];
    attractionIds: string[];
    hotelId?: string;
  }[];
}

export interface ManualCardUpdate extends Omit<ManualCardInput, "requestId" | "days" | "startDate"> {
  version: number;
  startDate: string | null;
}

export interface ManualCardRecord extends Omit<ManualCardUpdate, "operatorId"> {
  cardCode: string;
  duration: number;
  operatorId: string | null;
  owner: string | null;
  operator: string | null;
  canChangeOwner: boolean;
  canChangeOperator: boolean;
  coordinators: CardOption[];
}
