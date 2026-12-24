import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import en from "@/lang/package/en.json";
import zh from "@/lang/package/zh-cn.json";

const VALUES = zh.websiteConfig.catalog.presets;
const ENGLISH: typeof VALUES = en.websiteConfig.catalog.presets;
export type CatalogPreset = keyof typeof VALUES;

// These APIs store text, including existing Chinese seat names used in exact-match filters.
// The Chinese value identifies the preset in either locale. Preserve other text verbatim.
export function getCatalogOptions(group: CatalogPreset | undefined, custom: string[] = []) {
  const values: Record<string, string> = group ? VALUES[group] : {};
  const english: Record<string, string> = group ? ENGLISH[group] : {};
  const options = Object.entries(values).map(([key, value]) => ({
    value, english: english[key] ?? "", key: `websiteConfig.catalog.presets.${group}.${key}`,
  }));
  const known = new Set(Object.values(values));
  for (const value of new Set(custom)) {
    if (value && !known.has(value)) options.push({ value, english: "", key: "" });
  }
  return options;
}

type CatalogOption = ReturnType<typeof getCatalogOptions>[number];

export function filterCatalogOptions(options: CatalogOption[], query: string) {
  const term = query.trim().toLowerCase();
  if (!term) return options;
  return options.filter(({ value, english }) =>
    value.toLowerCase().includes(term) || english.toLowerCase().includes(term),
  );
}

export function useCatalogPreset(group: () => CatalogPreset | undefined, custom?: () => string[]) {
  const { t } = useI18n();
  const options = computed(() => getCatalogOptions(group(), custom?.()));
  const query = ref("");
  const filtered = computed(() => filterCatalogOptions(options.value, query.value));
  const allowCreate = computed(() => {
    const term = query.value.trim().toLowerCase();
    return Boolean(term) && !filtered.value.some(({ value, english }) =>
      value.toLowerCase() === term || english.toLowerCase() === term,
    );
  });

  function setQuery(value: string) {
    query.value = value;
  }

  function label(value: string) {
    const option = options.value.find((item) => item.value === value);
    return option?.key ? t(option.key) : value;
  }

  return { options, filtered, allowCreate, setQuery, label };
}
