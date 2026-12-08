import type {
  ItineraryItemType,
  ItineraryPriceUnit,
  ItineraryResourceItem,
} from "@/types/itinerary";
import type {
  AttractionRecord,
  GuideRecord,
  HotelRecord,
  RestaurantRecord,
  TransportRecord,
} from "@/types/resource";
import { createId, divideMoney, multiplyMoney, roundMoney, sumMoney } from "@/utils";

export interface ResourcePriceOption {
  id: string;
  type: ItineraryItemType;
  resourceId: string;
  resourceName: string;
  description?: string;
  isStandardPrice?: boolean;
  priceName: string;
  city: string;
  unit: ItineraryPriceUnit;
  unitCost: number;
  dinerCount?: number;
  details: ResourcePriceDetail[];
  searchText: string;
}

export interface ResourcePriceDetail {
  labelKey: string;
  value: string | number | null;
  format?: "money" | "translation" | "unit";
}

export interface PricingResources {
  hotels: HotelRecord[];
  restaurants: RestaurantRecord[];
  attractions: AttractionRecord[];
  transports: TransportRecord[];
  guides: GuideRecord[];
}

const attractionCategoryLabelKeys = {
  scenic: "attraction.categoryScenic",
  performance: "attraction.categoryPerformance",
  experience: "attraction.categoryExperience",
  transport: "attraction.categoryTransport",
  package: "attraction.categoryPackage",
} as const;

export function getHotelUnitCost(
  hotel: Pick<HotelRecord, "individualPrice" | "groupPrice" | "minimumGroupSize">,
  guestCount: number,
): number | null {
  const { groupPrice, minimumGroupSize } = hotel;
  const hasGroupPrice = groupPrice !== null && groupPrice >= 0;
  const hasMinimumGroupSize = minimumGroupSize !== null && minimumGroupSize > 0;
  if (hasGroupPrice && hasMinimumGroupSize && guestCount >= minimumGroupSize) {
    return groupPrice;
  }
  return hotel.individualPrice;
}

export function getResourcePriceOptions(
  resources: PricingResources,
  guestCount = 0,
): ResourcePriceOption[] {
  return [
    ...resources.hotels
      .filter((hotel) => hotel.status === "enabled" && getHotelUnitCost(hotel, guestCount) !== null)
      .map((hotel) => ({
        id: `hotel:${hotel.id}`,
        type: "hotel" as const,
        resourceId: hotel.id,
        resourceName: hotel.name,
        priceName: hotel.name,
        city: hotel.city,
        unit: hotel.unit,
        unitCost: getHotelUnitCost(hotel, guestCount)!,
        details: [
          { labelKey: "resource.code", value: hotel.code },
          { labelKey: "resource.hotelName", value: hotel.name },
          { labelKey: "common.cityRegion", value: `${hotel.province} / ${hotel.city}` },
          {
            labelKey: "resource.starRating",
            value: `hotel.ratings.${hotel.rating}`,
            format: "translation" as const,
          },
          { labelKey: "common.address", value: hotel.address },
          { labelKey: "resource.phone", value: hotel.phone },
          { labelKey: "hotel.facilities", value: hotel.facilities },
          { labelKey: "hotel.breakfast", value: hotel.breakfast },
          { labelKey: "hotel.nearby", value: hotel.nearby },
          {
            labelKey: "hotel.individualPrice",
            value: hotel.individualPrice,
            format: "money" as const,
          },
          {
            labelKey: "hotel.groupPrice",
            value: hotel.groupPrice,
            format: "money" as const,
          },
          { labelKey: "hotel.minimumGroupSize", value: hotel.minimumGroupSize ?? "" },
          { labelKey: "itinerary.priceUnit", value: hotel.unit, format: "unit" as const },
        ],
        searchText: `${hotel.name} ${hotel.city}`,
      })),
    ...resources.attractions
      .filter((attraction) =>
        attraction.status === "enabled" && attraction.price !== null,
      )
      .map((attraction) => ({
        id: `attraction:${attraction.id}`,
        type: "attraction" as const,
        resourceId: attraction.id,
        resourceName: attraction.name,
        description: attraction.description,
        isStandardPrice: attraction.isStandardPrice,
        priceName: "",
        city: attraction.area,
        unit: attraction.unit,
        unitCost: attraction.price!,
        details: [
          { labelKey: "resource.code", value: attraction.code },
          { labelKey: "resource.attractionName", value: attraction.name },
          { labelKey: "common.cityRegion", value: attraction.area },
          {
            labelKey: "attraction.category",
            value: attraction.category ? attractionCategoryLabelKeys[attraction.category] : "",
            format: attraction.category ? ("translation" as const) : undefined,
          },
          { labelKey: "attraction.restroomLocation", value: attraction.restroomLocation },
          { labelKey: "resource.description", value: attraction.description },
          { labelKey: "itinerary.resourceRemark", value: attraction.remark },
          { labelKey: "common.price", value: attraction.price!, format: "money" as const },
          { labelKey: "itinerary.priceUnit", value: attraction.unit, format: "unit" as const },
        ],
        searchText: `${attraction.name} ${attraction.area} ${attraction.description}`,
      })),
    ...resources.restaurants
      .filter((restaurant) =>
        restaurant.status === "enabled" && restaurant.price !== null && restaurant.description.trim(),
      )
      .map((restaurant) => ({
        id: `restaurant:${restaurant.id}`,
        type: "restaurant" as const,
        resourceId: restaurant.id,
        resourceName: restaurant.name,
        description: restaurant.description,
        isStandardPrice: restaurant.isStandardPrice,
        priceName: "",
        city: restaurant.city,
        unit: restaurant.unit,
        unitCost: restaurant.price!,
        dinerCount: restaurant.dinerCount ?? undefined,
        details: [
          { labelKey: "resource.code", value: restaurant.code },
          { labelKey: "resource.restaurantName", value: restaurant.name },
          { labelKey: "common.cityRegion", value: restaurant.city },
          { labelKey: "resource.cuisine", value: restaurant.cuisine },
          { labelKey: "common.address", value: restaurant.address },
          { labelKey: "common.contact", value: restaurant.contact },
          { labelKey: "resource.phone", value: restaurant.phone },
          { labelKey: "resource.description", value: restaurant.description },
          { labelKey: "itinerary.resourceRemark", value: restaurant.remark },
          { labelKey: "restaurant.priceUnit", value: restaurant.unit, format: "unit" as const },
          { labelKey: "restaurant.dinerCount", value: restaurant.dinerCount ?? "" },
          { labelKey: "common.price", value: restaurant.price!, format: "money" as const },
        ],
        searchText: `${restaurant.name} ${restaurant.city} ${restaurant.cuisine} ${restaurant.description}`,
      })),
  ];
}

export function calculateItem(
  option: ResourcePriceOption,
  quantity: number,
  unitCost: number | null = option.unitCost,
): ItineraryResourceItem {
  unitCost = unitCost === null ? null : roundMoney(unitCost);
  return {
    id: createId("item"),
    type: option.type,
    resourceId: option.resourceId,
    resourceName: option.resourceName,
    priceName: option.priceName,
    quantity,
    dinerCount: option.unit === "table" ? (option.dinerCount ?? null) : null,
    unit: option.unit,
    referencePrice: option.unitCost,
    referenceBasis: "resource_price",
    adjustmentReason: "",
    unitCost,
    totalCost:
      unitCost === null
        ? null
        : multiplyMoney(
          option.unit === "table" && option.dinerCount
            ? divideMoney(unitCost, option.dinerCount)
            : unitCost,
          quantity,
        ),
    remark: "",
    resourceNameEn: "",
    remarkEn: "",
  };
}

export function recalculateItem(item: ItineraryResourceItem) {
  if (item.unitCost === null) {
    item.totalCost = null;
    return;
  }
  item.unitCost = roundMoney(item.unitCost);
  if (item.unit === "table" && item.tableCount != null) {
    item.totalCost = multiplyMoney(item.unitCost, item.tableCount);
    return;
  }
  item.totalCost = multiplyMoney(
    item.unit === "table" && item.dinerCount
      ? divideMoney(item.unitCost, item.dinerCount)
      : item.unitCost,
    item.quantity,
  );
}

export function getDefaultResourceQuantity() {
  return 1;
}

/** 桌数餐食保存整团总价，展示时与报价一样逐项分摊并按分舍入。 */
export function getItemPerPersonCost(item: ItineraryResourceItem, pax: number | undefined): number | null {
  if (item.totalCost === null) return null;
  if (item.tableCount == null) return item.totalCost;
  return pax && pax > 0 ? divideMoney(item.totalCost, pax) : null;
}

export function getDayResourceCost(items: ItineraryResourceItem[], pax: number | undefined): number {
  return sumMoney(items.map(item => getItemPerPersonCost(item, pax) ?? 0));
}
