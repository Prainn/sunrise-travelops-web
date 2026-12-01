import { describe, expect, it } from "vitest";
import { hasServerRoute } from "./access";

describe("backend route grants", () => {
  it("requires the exact route returned by the current identity", () => {
    expect(hasServerRoute(["Dict"], "Dict")).toBe(true);
    expect(hasServerRoute(["Dict"], "DictItem")).toBe(false);
    expect(hasServerRoute(undefined, "Dict")).toBe(false);
  });
  it("uses the explicit module for the shared itinerary URL", () => {
    const routes = ["InquiryItineraries:website"];
    expect(hasServerRoute(routes, "InquiryItineraries", "website")).toBe(true);
    expect(hasServerRoute(routes, "InquiryItineraries")).toBe(false);
    expect(hasServerRoute(routes, "InquiryItineraries", "other")).toBe(false);
  });
});
