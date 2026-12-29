import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

// Resource and itinerary card tests use explicit stubs, without app-wide style generation.
export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { "@": fileURLToPath(new URL("../../../", import.meta.url)) } },
  test: {
    include: [
      "src/views/resources/components/ResourceEditorDialog.test.ts",
      "src/views/resources/website/*.test.ts",
      "src/views/website-inquiries/components/inbox-business-links.test.ts",
      "src/components/InboxSearchText/index.test.ts",
      "src/views/mail-inbox/MailCustomerInfo.test.ts",
      "src/views/mail-inbox/mail-archive.test.ts",
      "src/views/mail-inbox/mail-blacklist.test.ts",
      "src/views/whatsapp/components/WorkbenchBusinessLink.test.ts",
      "src/views/whatsapp/whatsapp-assistant.test.ts",
      "src/views/website-inquiries/itineraries/components/WebsiteMealDialog.test.ts",
      "src/views/website-inquiries/itineraries/components/WebsiteVehiclePrices.test.ts",
      "src/views/website-inquiries/itineraries/components/WebsiteDayCards.test.ts",
      "src/views/website-inquiries/itineraries/components/WebsiteDayArrangementsDialog.test.ts",
      "src/views/website-inquiries/ai-reviews/ai-review.test.ts",
      "src/views/website-assistant/assistant.test.ts",
      "src/views/tours/components/TourGuideAssignmentDialog.test.ts",
      "src/views/tours/components/TourEditorDialog.customer.test.ts",
      "src/views/tours/components/GuideServicesEditor.test.ts",
      "src/views/website-customers/website-customers.test.ts",
      "src/views/ledgers/direct/components/DirectLedgerDialog.test.ts",
      "src/views/system/notifications/notification-settings.test.ts",
    ],
    environment: fileURLToPath(new URL("./vitest.environment.ts", import.meta.url)),
  },
});
