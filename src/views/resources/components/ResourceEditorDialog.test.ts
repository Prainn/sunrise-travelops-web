/* eslint vue/one-component-per-file: off -- Explicit renderer stubs keep the dialog unit test fast and isolated. */
import { describe, expect, it, vi } from "vitest";
import { createRenderer, h, nextTick, ref, type ComponentPublicInstance } from "vue";
import type { ResourceFormField, ResourceRow } from "../types";

interface CapturedNumberProps {
  modelValue: number | null;
  min: number;
  max: number;
  precision?: number;
  valueOnClear: null;
  onUpdate: (value: number | null | undefined) => void;
}

const captured = vi.hoisted(() => ({
  numbers: [] as CapturedNumberProps[],
  onConfirmClick: null as null | (() => void),
}));

vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock("@/components/AppDialog/index.vue", () => ({
  default: {
    render(this: ComponentPublicInstance) {
      return h("div", [this.$slots.default?.(), this.$slots.footer?.()]);
    },
  },
}));

vi.mock("@/components/CitySelect.vue", () => ({
  default: { render: () => h("div") },
}));

vi.mock("@/components/StrictInputNumber/index.vue", () => ({
  default: {
    props: {
      modelValue: { type: [Number, Object], default: null },
      min: { type: Number, default: 0 },
      max: { type: Number, default: Infinity },
      precision: { type: Number, default: undefined },
      valueOnClear: { type: Object, default: null },
    },
    emits: ["update:modelValue"],
    render(
      this: ComponentPublicInstance & {
        modelValue: number | null;
        min: number;
        max: number;
        precision?: number;
        valueOnClear: null;
      },
    ) {
      captured.numbers.push({
        modelValue: this.modelValue,
        min: this.min,
        max: this.max,
        precision: this.precision,
        valueOnClear: this.valueOnClear,
        onUpdate: (value) => this.$emit("update:modelValue", value),
      });
      return h("input");
    },
  },
}));

vi.mock("../useResourceFormSubmit", () => ({
  useResourceFormSubmit: () => ({
    isSubmitting: ref(false),
    isSaving: ref(false),
    submitForm: async (run: () => Promise<void>) => {
      await run();
    },
  }),
}));

vi.mock("@/utils/validation-error", () => ({
  locateValidationError: vi.fn(),
}));

import ResourceEditorDialog from "./ResourceEditorDialog.vue";

function mountDialog(record: ResourceRow, fields: ResourceFormField[], submit: (row: ResourceRow) => Promise<unknown>) {
  captured.numbers = [];
  captured.onConfirmClick = null;

  interface StubNode {
    tag: string;
    children: StubNode[];
  }
  const renderer = createRenderer<StubNode, StubNode>({
    patchProp: () => {},
    insert: (child, parent) => parent.children.push(child),
    remove: () => {},
    createElement: (tag) => ({ tag, children: [] }),
    createText: (text) => ({ tag: text, children: [] }),
    createComment: () => ({ tag: "#comment", children: [] }),
    setText: () => {},
    setElementText: () => {},
    parentNode: () => null,
    nextSibling: () => null,
  });

  const passthrough = {
    render(this: ComponentPublicInstance) {
      return h("div", this.$slots.default?.());
    },
  };
  const buttonStub = {
    props: { type: { type: String, default: "" } },
    emits: ["click"],
    render(this: ComponentPublicInstance & { type: string }) {
      if (this.type === "primary") {
        captured.onConfirmClick = () => this.$emit("click");
      }
      return h("button", this.$slots.default?.());
    },
  };

  const app = renderer.createApp({
    render: () =>
      h(ResourceEditorDialog, {
        modelValue: true,
        record,
        fields,
        titleKey: "city.edit",
        isEditing: true,
        submit,
      }),
  });
  app.config.globalProperties.$t = (key: string) => key;
  for (const name of ["el-form", "el-form-item", "el-input", "el-select", "el-option", "el-radio-group", "el-radio"]) {
    app.component(name, passthrough);
  }
  app.component("ElButton", buttonStub);

  const root: StubNode = { tag: "root", children: [] };
  app.mount(root);
  return { unmount: () => app.unmount() };
}

describe("ResourceEditorDialog numeric field clearing", () => {
  const fields: ResourceFormField[] = [
    {
      prop: "elevationMeters",
      labelKey: "city.elevation",
      type: "number",
      min: -500,
      max: 9000,
      precision: 0,
    },
  ];

  it("normalizes cleared numeric values (undefined or null) to null instead of dropping or coercing to 0", async () => {
    const submitted: ResourceRow[] = [];
    const { unmount } = mountDialog(
      { id: "c1", code: "CITY-001", name: "Lijiang", elevationMeters: 2400, status: "enabled" },
      fields,
      async (row) => {
        submitted.push(row);
        return null;
      },
    );

    const lastInput = () => captured.numbers.at(-1)!;
    expect(lastInput().min).toBe(-500);
    expect(lastInput().max).toBe(9000);
    expect(lastInput().precision).toBe(0);
    expect(lastInput().valueOnClear).toBeNull();

    // Clearing via undefined normalizes to explicit null.
    lastInput().onUpdate(undefined);
    await nextTick();
    captured.onConfirmClick?.();
    await nextTick();
    expect(submitted.at(-1)?.elevationMeters).toBeNull();

    // Entering 0 stays numeric 0 (not null).
    lastInput().onUpdate(0);
    await nextTick();
    captured.onConfirmClick?.();
    await nextTick();
    expect(submitted.at(-1)?.elevationMeters).toBe(0);

    // Clearing via null stays explicit null.
    lastInput().onUpdate(null);
    await nextTick();
    captured.onConfirmClick?.();
    await nextTick();
    expect(submitted.at(-1)?.elevationMeters).toBeNull();

    unmount();
  });
});
