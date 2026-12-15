/* eslint vue/one-component-per-file: off -- Renderer stubs are declared inline for isolated component tests. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRenderer, defineComponent, nextTick, type ComponentPublicInstance } from "vue";
import { ApiError } from "@/api/request";
import type { DirectLedgerTourInput } from "@/types/direct-ledger";
import type { LedgerTourDraft } from "../tour-form";

const mocks = vi.hoisted(() => ({
  previewNumber: vi.fn(),
  createTour: vi.fn(),
  operators: vi.fn(),
  sources: vi.fn(),
  customerList: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  success: vi.fn(),
  perms: ["tour:create", "website:customer:list"] as string[],
}));

vi.mock("@/services/tour.service", () => ({
  tourService: {
    previewNumber: mocks.previewNumber,
    create: mocks.createTour,
    update: vi.fn(),
    operators: mocks.operators,
    sources: mocks.sources,
    flights: vi.fn().mockResolvedValue({ list: [], total: 0 }),
    guideLanguages: vi.fn().mockResolvedValue({ list: [], total: 0 }),
  },
}));
vi.mock("@/services/website-customer.service", () => ({
  websiteCustomerService: {
    list: mocks.customerList,
  },
}));
vi.mock("@/stores/user", () => ({
  useUserStore: () => ({
    userInfo: {
      scope: "website",
      roles: ["COORDINATOR"],
      userId: "collector-1",
      nickname: "收客",
      perms: mocks.perms,
    },
  }),
}));
vi.mock("@/utils/permission", () => ({
  hasUserPermission: (_user: unknown, permission: string) => mocks.perms.includes(permission),
}));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: "zh-cn" },
  }),
}));
vi.mock("element-plus", () => ({
  ElMessage: { error: mocks.error, warning: mocks.warning, success: mocks.success },
}));
vi.mock("@/lang/utils", () => ({
  translate: (key: string) => key,
}));
vi.mock("@/constants/identity", () => ({
  businessUnitName: (unit: string) => unit,
}));
vi.mock("@/components/AppDialog/index.vue", () => ({
  default: {
    props: { modelValue: Boolean },
    render(this: ComponentPublicInstance & { modelValue: boolean }) {
      return this.modelValue ? [this.$slots.default?.(), this.$slots.footer?.()] : null;
    },
  },
}));
vi.mock("@/components/BusinessItemSelect/index.vue", () => ({ default: { render: () => null } }));
vi.mock("@/components/ResourceSelect/index.vue", () => ({ default: { render: () => null } }));
vi.mock("@/components/StrictInputNumber/index.vue", () => ({ default: { render: () => null } }));
vi.mock("@/components/RemoteSelect/index.vue", () => ({ default: { render: () => null } }));

import TourEditorDialog from "./TourEditorDialog.vue";

type HostNode = { parent?: HostNode; children: HostNode[] };
const renderer = createRenderer<HostNode, HostNode>({
  createElement: () => ({ children: [] }),
  createText: () => ({ children: [] }),
  createComment: () => ({ children: [] }),
  setText: () => {},
  setElementText: () => {},
  patchProp: () => {},
  parentNode: (node) => node.parent ?? null,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  remove(node) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
  },
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    node.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(node);
    else parent.children.splice(index, 0, node);
  },
});

async function flush() {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve();
    await nextTick();
  }
}

let unmount: (() => void) | undefined;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.perms = ["tour:create", "website:customer:list"];
  mocks.operators.mockResolvedValue([{ id: "operator-1", name: "操作" }]);
  mocks.sources.mockResolvedValue([]);
  mocks.previewNumber.mockResolvedValue({ tourNo: "LYNX-261201AA1-USA" });
});

afterEach(() => {
  unmount?.();
  unmount = undefined;
});

function mountDialog(props: { ledgerDraft?: LedgerTourDraft | null } = {}) {
  let formModel: Record<string, unknown> = {};
  let numberInput: ((value: string) => void) | undefined;
  let saveClick: (() => Promise<void>) | undefined;
  const saved = vi.fn();
  const visibility = vi.fn();
  const app = renderer.createApp(TourEditorDialog, {
    modelValue: true,
    tour: null,
    ledgerDraft: props.ledgerDraft ?? null,
    onSaved: saved,
    "onUpdate:modelValue": visibility,
  });
  app.config.globalProperties.$t = (key: string) => key;
  const passthrough = defineComponent({
    render(this: ComponentPublicInstance) {
      return this.$slots.default?.();
    },
  });
  for (const name of [
    "ElRow",
    "ElCol",
    "ElFormItem",
    "ElRadioGroup",
    "ElRadioButton",
    "ElSelect",
    "ElOption",
    "ElDropdown",
    "ElDropdownMenu",
    "ElDropdownItem",
    "ElDatePicker",
    "ElSwitch",
    "ElDescriptions",
    "ElDescriptionsItem",
    "ElAlert",
  ]) {
    app.component(name, passthrough);
  }
  app.component("ElInput", defineComponent({
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
      return () => {
        if (attrs.maxlength === 160) {
          numberInput = (value: string) => {
            (attrs["onUpdate:modelValue"] as (value: string) => void)(value);
            (attrs.onInput as () => void)();
          };
        }
        return slots.append?.();
      };
    },
  }));
  app.component("ElForm", defineComponent({
    props: { model: { type: Object, required: true } },
    setup(formProps, { slots, expose }) {
      expose({
        validate: () => Promise.resolve(true),
        clearValidate: () => {},
      });
      return () => {
        formModel = formProps.model as Record<string, unknown>;
        return slots.default?.();
      };
    },
  }));
  app.component("ElButton", defineComponent({
    inheritAttrs: false,
    setup(_, { attrs }) {
      return () => {
        if (attrs.type === "primary") {
          saveClick = attrs.onClick as (() => Promise<void>) | undefined;
        }
        return null;
      };
    },
  }));
  const root: HostNode = { children: [] };
  app.mount(root);
  unmount = () => app.unmount();
  return {
    getForm: () => formModel,
    typeNumber: (value: string) => numberInput!(value),
    save: () => saveClick?.(),
    saved,
    visibility,
  };
}

describe("TourEditorDialog website customer selection", () => {
  it("previews in the same field and never overwrites a manual correction on a stale response or conflict", async () => {
    const ctx = mountDialog();
    await flush();
    const form = ctx.getForm();
    Object.assign(form, { countryItemId: "country-1", startDate: "2026-12-01", days: 2 });
    await flush();
    expect(form.tourNo).toBe("LYNX-261201AA1-USA");
    let resolvePreview!: (value: { tourNo: string }) => void;
    mocks.previewNumber.mockReturnValueOnce(new Promise((resolve) => { resolvePreview = resolve; }));
    form.startDate = "2026-12-02";
    await flush();
    ctx.typeNumber("  CUSTOM-01  ");
    resolvePreview({ tourNo: "LATE" });
    await flush();
    form.startDate = "2026-12-03";
    await flush();
    expect(form.tourNo).toBe("  CUSTOM-01  ");
    mocks.createTour.mockRejectedValueOnce(new ApiError("Duplicate", {
      code: "CONFLICT", status: 409, details: { reasonCode: "TOUR_NUMBER_TAKEN" },
    }));
    await ctx.save();
    expect(mocks.createTour.mock.calls[0]?.[0]).toMatchObject({ tourNo: "CUSTOM-01" });
    expect(mocks.error).toHaveBeenCalledWith("tour.numberTaken");
    expect(ctx.visibility).not.toHaveBeenCalledWith(false);
    ctx.typeNumber("CUSTOM-02");
    await ctx.save();
    expect(mocks.createTour.mock.calls[1]?.[0]).toMatchObject({ tourNo: "CUSTOM-02" });
    expect(ctx.saved).toHaveBeenCalledTimes(1);
  });

  it("preserves full form on 409 CUSTOMER_SELECTION_REQUIRED and submits top-level customerId on POST /tours", async () => {
    const ctx = mountDialog();
    await flush();

    const form = ctx.getForm();
    form.businessUnit = "website";
    form.countryItemId = "country-1";
    form.collectCoordinatorId = "collector-1";
    form.operatorId = "operator-1";
    form.contactName = "Alice";
    form.itinerarySummary = "Yunnan 8D";
    form.startDate = "2026-12-01";
    form.days = 8;
    form.adults = 2;
    form.pickupAt = "2026-12-01 10:00";
    form.dropAt = "2026-12-08 15:00";
    form.remark = "Keep this remark";
    await flush();

    mocks.createTour.mockRejectedValueOnce(
      new ApiError("客户身份不明确，请选择已有客户或新建客户", {
        code: "CONFLICT",
        status: 409,
        serverMessage: "客户身份不明确，请选择已有客户或新建客户",
        details: { reasonCode: "CUSTOMER_SELECTION_REQUIRED" },
      }),
    );

    await ctx.save();
    await flush();

    // First submit used auto mode (neither customerId nor newCustomer).
    expect(mocks.createTour).toHaveBeenCalledTimes(1);
    const firstBody = mocks.createTour.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(firstBody).not.toHaveProperty("tourNo");
    expect(firstBody).not.toHaveProperty("customerId");
    expect(firstBody).not.toHaveProperty("newCustomer");

    // Dialog stays open, entire form is preserved, mode prompts explicit customer selection.
    expect(ctx.visibility).not.toHaveBeenCalledWith(false);
    expect(ctx.saved).not.toHaveBeenCalled();
    expect(form.itinerarySummary).toBe("Yunnan 8D");
    expect(form.remark).toBe("Keep this remark");
    expect(form.customerMode).toBe("existing");
    expect(mocks.warning).toHaveBeenCalledWith("客户身份不明确，请选择已有客户或新建客户");

    // Coordinator selects an existing customer and resubmits -> top-level customerId.
    const customerId = "22222222-2222-4222-8222-222222222222";
    form.customerId = customerId;
    mocks.createTour.mockResolvedValueOnce({ id: "tour-1" });

    await ctx.save();
    await flush();

    expect(mocks.createTour).toHaveBeenCalledTimes(2);
    const secondBody = mocks.createTour.mock.calls[1]?.[0] as Record<string, unknown>;
    expect(secondBody.customerId).toBe(customerId);
    expect(secondBody).not.toHaveProperty("newCustomer");
    expect(ctx.saved).toHaveBeenCalledTimes(1);
    expect(ctx.visibility).toHaveBeenCalledWith(false);
  });

  it("preserves full ledger tour form on 409 CUSTOMER_SELECTION_REQUIRED and submits newCustomer inside tour object", async () => {
    const submit = vi.fn<(input: DirectLedgerTourInput) => Promise<unknown>>();
    const draft: LedgerTourDraft = {
      mode: "convert",
      businessUnit: "website",
      collectCoordinatorId: "collector-1",
      collectCoordinatorName: "收客",
      operatorId: "operator-1",
      operatorName: "操作",
      countryItemId: "country-1",
      countryName: "USA",
      startDate: "2026-12-01",
      itinerarySummary: "Kunming Dali",
      contactName: "Alice",
      submit,
    };

    const ctx = mountDialog({ ledgerDraft: draft });
    await flush();

    const form = ctx.getForm();
    form.days = 5;
    form.adults = 3;
    form.dropAt = "2026-12-05 14:00";
    form.remark = "Ledger remark";
    ctx.typeNumber("LEDGER-001");

    submit.mockRejectedValueOnce(
      new ApiError("客户身份不明确，请选择已有客户或新建客户", {
        code: "CONFLICT",
        status: 409,
        serverMessage: "客户身份不明确，请选择已有客户或新建客户",
        details: { reasonCode: "CUSTOMER_SELECTION_REQUIRED" },
      }),
    );

    await ctx.save();
    await flush();

    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0]?.[0]).toMatchObject({ tourNo: "LEDGER-001" });
    expect(submit.mock.calls[0]?.[0]).not.toHaveProperty("customerId");
    expect(submit.mock.calls[0]?.[0]).not.toHaveProperty("newCustomer");
    expect(form.remark).toBe("Ledger remark");
    expect(form.customerMode).toBe("existing");
    expect(ctx.visibility).not.toHaveBeenCalledWith(false);

    // Coordinator chooses explicit new customer and resubmits -> newCustomer: true inside tour.
    form.customerMode = "new";
    submit.mockResolvedValueOnce({ id: "ledger-1" });

    await ctx.save();
    await flush();

    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1]?.[0]).toMatchObject({ newCustomer: true });
    expect(submit.mock.calls[1]?.[0]).not.toHaveProperty("customerId");
    expect(ctx.saved).toHaveBeenCalledTimes(1);
  });
});
