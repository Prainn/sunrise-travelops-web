import type { MenuGroup } from "@/types/menu-permissions";

export function getMenuGroups(groups: MenuGroup[], allowed: Set<string>, checked: Set<string>) {
  return groups.map(group => {
    const keys = group.children.map(item => item.menuKey).filter(key => allowed.has(key));
    const selected = keys.filter(key => checked.has(key)).length;
    return {
      ...group,
      keys,
      selected,
      all: keys.length > 0 && selected === keys.length,
      partial: selected > 0 && selected < keys.length,
    };
  });
}

// 同一授权键可以出现在不同分组，保存时只提交一次。
export function setMenuSelection(checked: Set<string>, allowed: Set<string>, keys: string[], value: boolean) {
  const next = new Set(checked);
  for (const key of keys) {
    if (!allowed.has(key)) continue;
    if (value) next.add(key);
    else next.delete(key);
  }
  return next;
}
