/* eslint vue/one-component-per-file: off -- This renderer test supplies multiple component stubs. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRenderer, defineComponent, h, nextTick, reactive, type Component, type ComponentPublicInstance } from "vue";
import type {
  CatalogCityProfile,
  CatalogPage,
  CatalogRow,
  CatalogTrain,
  WebsiteCity,
  WebsiteConfigEditorProps,
  WebsiteConfigPage,
} from "@/types/website";

const mocks = vi.hoisted(() => ({
  catalogList: vi.fn(),
  configList: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  translate: vi.fn((key: string) => key),
  scope: "website",
  editable: true,
  isConflict: vi.fn<(_error: unknown) => boolean>(() => false),
  selects: new Map<number, Record<string, unknown>>(),
  elSelects: new Map<number, Record<string, unknown>>(),
  elInputs: new Map<number, Record<string, unknown>>(),
  elDates: new Map<number, Record<string, unknown>>(),
  editor: undefined as (WebsiteConfigEditorProps & {
    rows: unknown[];
    onViewTrains?: (payload: { id: string; label: string }) => void;
  }) | undefined,
  routeSubGroup: undefined as Record<string, unknown> | undefined,
  knowledgePanel: undefined as Record<string, unknown> | undefined,
  routeQuery: {} as Record<string, string | undefined>,
  routerReplace: vi.fn(),
}));

const editorComponent = vi.hoisted(() => ({
  props: [
    "rows", "version", "businessUnit", "references", "editable", "saving",
    "saveRecord", "deleteRecord", "activeDay", "defaultLinkId", "defaultLinkSource",
  ],
  render(this: {
    $props: WebsiteConfigEditorProps & { rows: unknown[] };
    $attrs: Record<string, unknown>;
  }) {
    mocks.editor = { ...this.$props, ...this.$attrs };
    return null;
  },
}));

vi.mock("./components/WebsiteVehicles.vue", () => ({ default: { render: () => null } }));
vi.mock("./components/WebsiteKnowledgePanel.vue", () => ({ default: {
  render(this: ComponentPublicInstance) {
    mocks.knowledgePanel = this.$attrs;
    return null;
  },
  beforeUnmount() {
    mocks.knowledgePanel = undefined;
  },
} }));
vi.mock("./components/WebsiteConfigCities.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteCatalogPlaces.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigHotels.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigAttractions.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigRoutes.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteCatalogJourneys.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteCatalogTrains.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigPatterns.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigSkeletons.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteConfigTemplates.vue", () => ({ default: editorComponent }));
vi.mock("./components/WebsiteCatalogSelect.vue", () => ({ default: {
  render(this: ComponentPublicInstance) { mocks.selects.set(this.$.uid, this.$attrs); return null; },
  beforeUnmount(this: ComponentPublicInstance) { mocks.selects.delete(this.$.uid); },
} }));
vi.mock("./components/WebsiteConfigSelect.vue", () => ({ default: {
  render(this: ComponentPublicInstance) { mocks.selects.set(this.$.uid, this.$attrs); return null; },
  beforeUnmount(this: ComponentPublicInstance) { mocks.selects.delete(this.$.uid); },
} }));
vi.mock("@/services/website.service", () => ({
  websiteService: {
    catalogRecords: mocks.catalogList,
    configRecords: mocks.configList,
    createConfigRecord: mocks.create,
    updateConfigRecord: mocks.update,
    deleteConfigRecord: mocks.remove,
  },
  websiteErrorMessage: (error: Error) => error.message,
  isWebsiteVersionConflict: (error: unknown) => mocks.isConflict(error),
}));
vi.mock("@/stores/user", () => ({ useUserStore: () => ({ userInfo: { scope: mocks.scope } }) }));
vi.mock("@/utils/permission", () => ({ hasUserPermission: () => mocks.editable }));
vi.mock("vue-router", () => ({
  onBeforeRouteLeave: vi.fn(),
  useRoute: () => ({ query: mocks.routeQuery }),
  useRouter: () => ({ replace: mocks.routerReplace }),
}));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: mocks.translate }) }));
vi.mock("element-plus", () => ({ ElMessage: { success: mocks.success, error: mocks.error }, ElMessageBox: { confirm: mocks.confirm } }));
vi.mock("@/components/PageShell/index.vue", () => ({ default: { render(this: ComponentPublicInstance) { return h("section", [this.$slots.actions?.(), this.$slots.default?.()]); } } }));
vi.mock("@/components/SectionCard/index.vue", () => ({ default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } } }));
vi.mock("@/components/TableToolbar/index.vue", () => ({ default: { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } } }));
vi.mock("@/components/FilterBar/index.vue", () => ({ default: { name: "TestFilterBar", render(this: ComponentPublicInstance) { return [this.$slots.default?.(), this.$slots.actions?.()]; } } }));
vi.mock("@/components/FeedbackState/index.vue", () => ({ default: { render: () => null } }));
vi.mock("@/components/Pagination/index.vue", () => ({ default: { name: "TestPagination", render: () => null } }));
import WebsiteResources from "./index.vue";
import WebsiteConfigActionsColumn from "./components/WebsiteConfigActionsColumn.vue";

type HostNode = { parent?: HostNode; children: HostNode[] };
const renderer = createRenderer<HostNode, HostNode>({
  createElement: () => ({ children: [] }), createText: () => ({ children: [] }), createComment: () => ({ children: [] }),
  setText: () => {}, setElementText: () => {}, patchProp: () => {},
  parentNode: (node) => node.parent ?? null,
  nextSibling: (node) => node.parent?.children[node.parent.children.indexOf(node) + 1] ?? null,
  remove(node) { if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1); },
  insert(node, parent, anchor) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    node.parent = parent;
    const index = anchor ? parent.children.indexOf(anchor) : -1;
    if (index < 0) parent.children.push(node); else parent.children.splice(index, 0, node);
  },
});

let tabs: Record<string, unknown>;
let pagination: Record<string, unknown>;
let filterBar: Record<string, unknown>;
let unmount: (() => void) | undefined;

function unmountPage() {
  unmount?.();
  unmount = undefined;
}
const city: WebsiteCity = { id: "city-1", nameZh: "城市", nameEn: "City", resourceId: null, status: "enabled" };
const cityRow: CatalogRow<WebsiteCity, CatalogCityProfile> = { record: city, info: {}, warnings: [] };
const catalogData = (version = 7, page = 1, total = 21): CatalogPage<WebsiteCity, CatalogCityProfile> => ({
  list: [cityRow], total, page, pageSize: 20, version, references: {},
});
const legacyData = (version = 7, page = 1, total = 21): WebsiteConfigPage => ({
  list: [city], total, page, pageSize: 20, version, references: {},
});

async function flush() {
  await Promise.resolve();
  await nextTick();
  await Promise.resolve();
  await nextTick();
}

let loadingVisible = false;
function mount() {
  const app = renderer.createApp(WebsiteResources as Component);
  app.config.globalProperties.$t = (key: string) => key;
  app.directive("loading", (_, binding) => { loadingVisible = Boolean(binding.value); });
  app.component("ElTabs", defineComponent({ inheritAttrs: false, setup(_, { attrs, slots }) { return () => { tabs = attrs; return h("div", slots.default?.()); }; } }));
  app.component("ElTabPane", { render: () => null });
  app.component("ElRadioGroup", defineComponent({ inheritAttrs: false, setup(_, { attrs, slots }) { return () => { mocks.routeSubGroup = attrs; return h("div", slots.default?.()); }; } }));
  app.component("ElRadioButton", { render: () => null });
  app.component("ElTag", { render: () => null });
  app.component("ElAlert", { render: () => null });
  app.component("ElButton", { render: () => null });
  app.component("ElFormItem", { render(this: ComponentPublicInstance) { return this.$slots.default?.(); } });
  app.component("ElInput", defineComponent({
    inheritAttrs: false,
    setup() { return () => null; },
    mounted() { mocks.elInputs.set(this.$.uid, this.$attrs); },
    updated() { mocks.elInputs.set(this.$.uid, this.$attrs); },
    beforeUnmount() { mocks.elInputs.delete(this.$.uid); },
  }));
  app.component("ElSelect", defineComponent({
    inheritAttrs: false,
    setup(_, { slots }) { return () => h("div", slots.default?.()); },
    mounted() { mocks.elSelects.set(this.$.uid, this.$attrs); },
    updated() { mocks.elSelects.set(this.$.uid, this.$attrs); },
    beforeUnmount() { mocks.elSelects.delete(this.$.uid); },
  }));
  app.component("ElDatePicker", defineComponent({
    inheritAttrs: false,
    setup() { return () => null; },
    mounted() { mocks.elDates.set(this.$.uid, this.$attrs); },
    updated() { mocks.elDates.set(this.$.uid, this.$attrs); },
    beforeUnmount() { mocks.elDates.delete(this.$.uid); },
  }));
  app.component("ElTimePicker", { render: () => null });
  app.component("ElOption", { render: () => null });
  app.mixin({
    beforeUpdate() { if (this.$options.name === "TestPagination") pagination = this.$attrs; },
    mounted() { if (this.$options.name === "TestPagination") pagination = this.$attrs; },
  });
  app.mixin({
    beforeUpdate() { if (this.$options.name === "TestFilterBar") filterBar = this.$attrs; },
    mounted() { if (this.$options.name === "TestFilterBar") filterBar = this.$attrs; },
  });
  app.mount({ children: [] });
  unmount = () => app.unmount();
}

function changeTab(value: string) {
  (tabs["onUpdate:modelValue"] as (value: string) => void)(value);
}
function changePage(value: number) {
  (pagination["onUpdate:page"] as (value: number) => void)(value);
  (pagination.onPagination as () => void)();
}
function keywordInput() {
  return [...mocks.elInputs.values()][0]!;
}

beforeEach(() => {
  vi.useFakeTimers();
  mocks.scope = "website";
  mocks.editable = true;
  mocks.selects.clear();
  mocks.elSelects.clear();
  mocks.elInputs.clear();
  mocks.elDates.clear();
  mocks.routeSubGroup = undefined;
  mocks.knowledgePanel = undefined;
  mocks.routeQuery = reactive<Record<string, string | undefined>>({});
  vi.resetAllMocks();
  mocks.routerReplace.mockImplementation(({ query }: { query?: Record<string, string | undefined> }) => {
    for (const key of Object.keys(mocks.routeQuery)) delete mocks.routeQuery[key];
    for (const [key, val] of Object.entries(query ?? {})) {
      if (val !== undefined) mocks.routeQuery[key] = val;
    }
    return Promise.resolve();
  });
  mocks.isConflict.mockReturnValue(false);
  mocks.catalogList.mockResolvedValue(catalogData());
  mocks.configList.mockResolvedValue(legacyData());
  mocks.confirm.mockResolvedValue(undefined);
});
afterEach(() => { unmountPage(); vi.useRealTimers(); });

describe("website configuration actions", () => {
  it.each([false, true])("uses the current row and respects editable=%s", (editable) => {
    const onOpen = vi.fn();
    const onRemove = vi.fn();
    const buttons = new Map<string, () => void>();
    const app = renderer.createApp(WebsiteConfigActionsColumn as Component, { editable, onOpen, onRemove });
    app.config.globalProperties.$t = (key: string) => key;
    app.component("ElTableColumn", defineComponent({
      setup(_, { slots }) { return () => h("div", slots.default?.({ row: city })); },
    }));
    app.component("ElButton", defineComponent({
      emits: ["click"],
      setup(_, { emit, slots }) {
        return () => {
          const label = slots.default?.()[0]?.children;
          if (typeof label === "string") buttons.set(label.trim(), () => emit("click"));
          return null;
        };
      },
    }));
    app.mount({ children: [] });
    unmount = () => app.unmount();
    const openLabel = editable ? "common.edit" : "common.view";
    expect([...buttons.keys()]).toEqual(editable ? [openLabel, "common.delete"] : [openLabel]);
    buttons.get(openLabel)!();
    expect(onOpen).toHaveBeenCalledWith(city);
    buttons.get("common.delete")?.();
    if (editable) expect(onRemove).toHaveBeenCalledWith(city.id);
    else expect(onRemove).not.toHaveBeenCalled();
  });
});

describe("website resource loading and writes", () => {
  it("loads catalog groups via /catalog/:group and sends profile on update", async () => {
    mocks.scope = "headquarters";
    mount();
    await flush();
    expect(mocks.catalogList).toHaveBeenCalledExactlyOnceWith("cities", { businessUnit: "website", page: 1, pageSize: 20 });
    expect(mocks.editor?.businessUnit).toBe("website");
    const profile: CatalogCityProfile = { id: city.id, overview: "热海与古镇" };
    await mocks.editor!.saveRecord(city, false, profile);
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith("cities", 7, city, "website", profile);
  });

  it("blocks all writes when user only has read-only permission", async () => {
    mocks.editable = false;
    mount();
    await flush();
    expect(mocks.editor?.editable).toBe(false);
    expect(await mocks.editor!.saveRecord(city, false)).toBe(false);
    expect(await mocks.editor!.deleteRecord(city.id)).toBe(false);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it.each(["cities", "places", "attractions", "hotels", "routes", "trains"])("searches catalog %s on server and keeps filter across pages", async (group) => {
    mount(); await flush();
    changeTab(group); await flush();
    changePage(2); await flush();
    (keywordInput()["onUpdate:modelValue"] as (value: string) => void)("  勐腊站  ");
    await flush(); await vi.advanceTimersByTimeAsync(300); await flush();
    expect(mocks.catalogList).toHaveBeenLastCalledWith(group, { businessUnit: "website", page: 1, pageSize: 20, keyword: "勐腊站" });
    changePage(2); await flush();
    expect(mocks.catalogList).toHaveBeenLastCalledWith(group, { businessUnit: "website", page: 2, pageSize: 20, keyword: "勐腊站" });
    (filterBar.onReset as () => void)(); await flush();
    expect(mocks.catalogList).toHaveBeenLastCalledWith(group, { businessUnit: "website", page: 1, pageSize: 20 });
  });

  it.each(["patterns", "skeletons", "templates"])("keeps legacy %s on /config/:group", async (group) => {
    mount(); await flush();
    changeTab(group); await flush();
    expect(mocks.configList).toHaveBeenLastCalledWith(group, { businessUnit: "website", page: 1, pageSize: 20 });
  });

  it("switches routes sub-tab to journeys and jumps to trains filtered by linkId", async () => {
    mount(); await flush();
    changeTab("routes"); await flush();
    expect(mocks.catalogList).toHaveBeenLastCalledWith("routes", { businessUnit: "website", page: 1, pageSize: 20 });
    (mocks.routeSubGroup!["onUpdate:modelValue"] as (value: string) => void)("journeys");
    await flush();
    expect(mocks.catalogList).toHaveBeenLastCalledWith("journeys", { businessUnit: "website", page: 1, pageSize: 20 });
    (mocks.editor!.onViewTrains as (payload: { id: string; label: string }) => void)({ id: "journey-rail-1", label: "昆明-西双版纳铁路" });
    await flush();
    expect(mocks.editor).toMatchObject({ defaultLinkId: "journey-rail-1", defaultLinkSource: "journeys" });
    expect(mocks.catalogList).toHaveBeenLastCalledWith("trains", {
      businessUnit: "website",
      page: 1,
      pageSize: 20,
      linkId: "journey-rail-1",
    });
  });

  it("handles 409 conflict by keeping version and rows without silent overwrite", async () => {
    mount(); await flush();
    mocks.isConflict.mockReturnValueOnce(true);
    mocks.create.mockRejectedValueOnce(new Error("版本冲突"));
    const editor = mocks.editor!;
    expect(await editor.saveRecord(city, true)).toBe(false);
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith("cities", 7, city, "website", undefined);
    expect(mocks.catalogList).toHaveBeenCalledTimes(1);
    expect(editor.version).toBe(7);
    expect(mocks.error).toHaveBeenCalledWith("websiteConfig.catalog.conflictReload");
  });

  it("saves verification for one train using the current version and reloads the list", async () => {
    const trainRow: CatalogRow<CatalogTrain> = {
      record: {
        id: "train-1",
        status: "enabled",
        linkId: "route-1",
        number: "D87",
        type: "emu",
        fromStationId: "st-1",
        toStationId: "st-2",
        departure: "08:08",
        arrival: "11:24",
        dayOffset: 0,
        service: "normal",
      },
      info: { durationMinutes: 196 },
      warnings: [],
    };
    mocks.catalogList.mockResolvedValue({ list: [trainRow], total: 1, page: 1, pageSize: 20, version: 12, references: {} });
    mount(); await flush();
    changeTab("trains"); await flush();
    const updated = { ...trainRow.record, evidence: { pending: true } };
    const reads = mocks.catalogList.mock.calls.length;
    expect(await mocks.editor!.saveRecord(updated, false)).toBe(true);
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith("trains", 12, updated, "website", undefined);
    expect(mocks.catalogList).toHaveBeenCalledTimes(reads + 1);
  });

  it("does not write on cancelled deletion and returns to valid page after deleting last row", async () => {
    mount(); await flush();
    expect(await mocks.editor!.deleteRecord("stale-id")).toBe(false);
    expect(mocks.confirm).not.toHaveBeenCalled();
    let cancel!: () => void;
    mocks.confirm.mockReturnValueOnce(new Promise((_, reject) => { cancel = () => reject("cancel"); }));
    const pending = mocks.editor!.deleteRecord(city.id);
    await flush();
    expect(mocks.editor!.saving).toBe(true);
    expect(loadingVisible).toBe(false);
    cancel();
    expect(await pending).toBe(false);
    await flush();
    expect(mocks.remove).not.toHaveBeenCalled();

    mocks.catalogList.mockResolvedValueOnce(catalogData(7, 2));
    changePage(2); await flush();
    mocks.remove.mockResolvedValue({ version: 8 });
    mocks.catalogList.mockResolvedValueOnce({ ...catalogData(8, 2, 20), list: [] }).mockResolvedValueOnce(catalogData(8, 1, 20));
    expect(await mocks.editor!.deleteRecord(city.id)).toBe(true);
    await flush();
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith("cities", city.id, 7, "website");
    expect(mocks.catalogList).toHaveBeenLastCalledWith("cities", { businessUnit: "website", page: 1, pageSize: 20 });
    expect(mocks.editor?.version).toBe(8);
  });

  it("passes the cited attraction to the editor and clears the link when changing tabs", async () => {
    Object.assign(mocks.routeQuery, { tab: "attractions", keyword: "松赞林寺", attractionId: "temple", sourceVersion: "7" });
    mount(); await flush();
    expect(mocks.catalogList).toHaveBeenCalledWith("attractions", expect.objectContaining({ keyword: "松赞林寺" }));
    expect(mocks.editor).toMatchObject({ "attraction-id": "temple", "source-version": 7 });
    changeTab("knowledge"); await flush();
    expect(mocks.routeQuery).toEqual({ tab: "knowledge" });
  });

  it("syncs active tab and sub-view with URL query and restores directly on reload", async () => {
    mount(); await flush();
    expect(mocks.routerReplace).not.toHaveBeenCalled();

    changeTab("knowledge"); await flush();
    expect(mocks.routerReplace).toHaveBeenLastCalledWith({
      query: expect.objectContaining({ tab: "knowledge", view: undefined }),
    });
    expect(mocks.routeQuery).toEqual({ tab: "knowledge" });

    (mocks.knowledgePanel!["onUpdate:view"] as (value: string) => void)("imports");
    await flush();
    expect(mocks.routeQuery).toEqual({ tab: "knowledge", view: "imports" });

    // 模拟刷新：直接带 ?tab=knowledge&view=imports 重新挂载，不额外请求 cities
    unmountPage();
    mocks.catalogList.mockClear();
    mocks.routerReplace.mockClear();
    mocks.routeQuery = reactive<Record<string, string | undefined>>({ tab: "knowledge", view: "imports" });
    mount(); await flush();
    expect(tabs.modelValue).toBe("knowledge");
    expect(mocks.knowledgePanel?.view).toBe("imports");
    expect(mocks.catalogList).not.toHaveBeenCalled();

    // 切到交通段 -> 地点间路程后同步 view=journeys，刷新后直接恢复到 journeys
    changeTab("routes"); await flush();
    expect(mocks.routeQuery).toEqual({ tab: "routes" });
    (mocks.routeSubGroup!["onUpdate:modelValue"] as (value: string) => void)("journeys");
    await flush();
    expect(mocks.routeQuery).toEqual({ tab: "routes", view: "journeys" });

    unmountPage();
    mocks.catalogList.mockClear();
    mocks.routeQuery = reactive<Record<string, string | undefined>>({ tab: "routes", view: "journeys" });
    mount(); await flush();
    expect(tabs.modelValue).toBe("routes");
    expect(mocks.catalogList).toHaveBeenCalledExactlyOnceWith("journeys", { businessUnit: "website", page: 1, pageSize: 20 });
  });
});
