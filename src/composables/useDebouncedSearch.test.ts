import { effectScope, ref } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useDebouncedSearch } from "./useDebouncedSearch";

function setup() {
  vi.useFakeTimers();
  const scope = effectScope();
  const active = ref(true);
  const search = vi.fn();
  const onInput = vi.fn();
  const query = scope.run(() => useDebouncedSearch({ search, onInput, active: () => active.value }))!;
  return { scope, active, search, onInput, query };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("automatic list search", () => {
  it("invalidates old results immediately and coalesces edits for 300 ms", () => {
    const { scope, search, onInput, query } = setup();
    query.schedule();
    vi.advanceTimersByTime(220);
    query.schedule();
    expect(onInput).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(299);
    expect(search).not.toHaveBeenCalled();
    expect(query.isPending()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(search).toHaveBeenCalledOnce();
    expect(query.isPending()).toBe(false);
    scope.stop();
  });

  it("drops a queued search after an immediate query or when disposed", () => {
    const { scope, search, query } = setup();
    query.schedule();
    query.cancel();
    vi.advanceTimersByTime(400);
    expect(query.isPending()).toBe(false);
    query.schedule();
    scope.stop();
    vi.advanceTimersByTime(400);
    expect(search).not.toHaveBeenCalled();
  });

  it("resumes only pending edits after switching tabs", () => {
    const { scope, active, search, query } = setup();
    query.schedule();
    active.value = false;
    vi.advanceTimersByTime(500);
    expect(search).not.toHaveBeenCalled();
    active.value = true;
    vi.advanceTimersByTime(300);
    active.value = false;
    active.value = true;
    vi.advanceTimersByTime(500);
    expect(search).toHaveBeenCalledOnce();
    scope.stop();
  });
});
