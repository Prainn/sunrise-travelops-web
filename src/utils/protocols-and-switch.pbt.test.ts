import fc from "fast-check";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/api/request", () => ({ ApiError: class extends Error {} }));

import { createSseParser, SseFrameTooLargeError, type SseMessage } from "./sse-parser";
import { safeRedirectTarget } from "./redirect-target";
import {
  createAccountSwitchCoordinator,
  LOCK_UNAVAILABLE,
  type SwitchBlockReason,
  type SwitchBus,
  type SwitchLocks,
  type SwitchMessage,
} from "./account-switch";
import { parseMessageText, plainMessageText } from "@/views/whatsapp/message-format";
import { mergeMessages, sortMessages } from "@/views/whatsapp/message-utils";
import { findInvalidMailAddresses, parseMailAddresses } from "@/views/mail-inbox/mail-addresses";
import type { WhatsappMessage } from "@/types/whatsapp";

describe("PBT: SSE chunk-boundary invariance and frame size guard", () => {
  it("emits identical events regardless of arbitrary byte chunk splitting and EOL styles", () => {
    const eolArb = fc.constantFrom("\n", "\r\n", "\r");
    const eventArb = fc.record({
      event: fc.constantFrom("message", "conversation.changed", "summary.changed", "ready"),
      lines: fc.array(
        fc.string({ minLength: 0, maxLength: 30 }).filter((s) => !/[\r\n]/.test(s)),
        { minLength: 1, maxLength: 4 },
      ),
      eol: eolArb,
    });

    fc.assert(
      fc.property(
        fc.array(eventArb, { minLength: 1, maxLength: 8 }),
        fc.array(fc.integer({ min: 1, max: 17 }), { minLength: 1, maxLength: 40 }),
        (events, chunkSizes) => {
          const raw = events
            .map(
              (ev) =>
                `event: ${ev.event}${ev.eol}${ev.lines.map((l) => `data: ${l}`).join(ev.eol)}${ev.eol}${ev.eol}`,
            )
            .join("");
          const bytes = new TextEncoder().encode(raw);

          const singleOut: SseMessage[] = [];
          const single = createSseParser((m) => singleOut.push(m));
          single.push(bytes);
          single.end();

          const splitOut: SseMessage[] = [];
          const split = createSseParser((m) => splitOut.push(m));
          let offset = 0;
          let step = 0;
          while (offset < bytes.length) {
            const size = chunkSizes[step % chunkSizes.length]!;
            split.push(bytes.subarray(offset, offset + size));
            offset += size;
            step++;
          }
          split.end();

          expect(splitOut).toEqual(singleOut);
          expect(splitOut).toHaveLength(events.length);
        },
      ),
      { numRuns: 150 },
    );
  });

  it("throws SseFrameTooLargeError whenever an unterminated frame exceeds limit", () => {
    fc.assert(
      fc.property(fc.integer({ min: 16, max: 128 }), (limit) => {
        const parser = createSseParser(() => {}, limit);
        const payload = new TextEncoder().encode(`data: ${"a".repeat(limit + 10)}`);
        expect(() => parser.push(payload)).toThrow(SseFrameTooLargeError);
      }),
      { numRuns: 30 },
    );
  });
});

describe("PBT: open-redirect defense, WhatsApp parsers and mail addresses", () => {
  it("always produces a safe internal non-login path from safeRedirectTarget", () => {
    const adversarialPathArb = fc.oneof(
      fc.string({ minLength: 0, maxLength: 120 }),
      fc.constantFrom(
        "//evil.example/steal",
        "https://evil.example/path",
        "javascript:alert(1)",
        "/\\evil.example",
        "/%2f%2fevil.example",
        "/login",
        "/login?redirect=/dashboard",
        "/dashboard\r\nSet-Cookie: a=b",
        `/${"a".repeat(3000)}`,
      ),
    );

    fc.assert(
      fc.property(adversarialPathArb, (candidate) => {
        const safe = safeRedirectTarget(candidate);
        expect(safe.startsWith("/")).toBe(true);
        expect(safe.startsWith("//")).toBe(false);
        expect(safe).not.toContain("\\");
        expect(safe).not.toMatch(/\p{Cc}/u);
        expect(safe === "/login" || safe.startsWith("/login?") || safe.startsWith("/login/")).toBe(
          false,
        );
      }),
      { numRuns: 200 },
    );
  });

  it("keeps WhatsApp formatter total/safe and message merging strictly ordered with unique IDs", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 120 }), (text) => {
        const blocks = parseMessageText(text);
        expect(Array.isArray(blocks)).toBe(true);
        const plain = plainMessageText(text);
        expect(typeof plain).toBe("string");
      }),
      { numRuns: 150 },
    );

    const msgArb = fc
      .record({
        id: fc.constantFrom("m1", "m2", "m3", "m4", "m5", "m6"),
        sec: fc.integer({ min: 0, max: 1000 }),
        seq: fc.integer({ min: 1, max: 99999 }).map(String),
        body: fc.string({ maxLength: 16 }),
      })
      .map(
        (m) =>
          ({
            id: m.id,
            seq: m.seq,
            occurredAt: new Date(Date.UTC(2026, 9, 1, 0, 0, m.sec)).toISOString(),
            text: m.body,
          }) as unknown as WhatsappMessage,
      );

    fc.assert(
      fc.property(
        fc.array(msgArb, { maxLength: 12 }),
        fc.array(msgArb, { maxLength: 12 }),
        (a, b) => {
          const merged = mergeMessages(a, b);
          const ids = merged.map((m) => m.id);
          expect(new Set(ids).size).toBe(ids.length);
          const expectedIds = new Set([...a.map((m) => m.id), ...b.map((m) => m.id)]);
          expect(new Set(ids)).toEqual(expectedIds);
          expect(merged).toEqual(sortMessages(merged));
          for (let i = 1; i < merged.length; i++) {
            const prev = merged[i - 1]!;
            const cur = merged[i]!;
            const prevTs = Date.parse(prev.occurredAt);
            const curTs = Date.parse(cur.occurredAt);
            expect(
              prevTs < curTs || (prevTs === curTs && BigInt(prev.seq) <= BigInt(cur.seq)),
            ).toBe(true);
          }
        },
      ),
      { numRuns: 150 },
    );
  });

  it("extracts valid emails cleanly across mixed separators and display-name brackets", () => {
    const emailArb = fc
      .tuple(
        fc.stringMatching(/^[a-z0-9]{1,8}$/),
        fc.stringMatching(/^[a-z]{2,8}$/),
        fc.constantFrom("com", "cn", "org"),
      )
      .map(([u, d, tld]) => `${u}@${d}.${tld}`);

    fc.assert(
      fc.property(
        fc.array(emailArb, { minLength: 1, maxLength: 5 }),
        fc.constantFrom(", ", "; ", "，", "；", "\n", "\r\n"),
        fc.boolean(),
        (emails, sep, withNames) => {
          const raw = emails
            .map((email, idx) => (withNames ? `User ${idx} <${email}>` : email))
            .join(sep);
          const parsed = parseMailAddresses(raw);
          expect(parsed).toEqual(emails);
          expect(findInvalidMailAddresses(parsed)).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("PBT (Stateful Model): multi-tab account switch coordinator", () => {
  type Payload = { token: string };

  function createWorld() {
    const buses = new Set<Set<(message: SwitchMessage<Payload>) => void>>();
    const makeBus = (): SwitchBus<Payload> => {
      const handlers = new Set<(message: SwitchMessage<Payload>) => void>();
      buses.add(handlers);
      return {
        post(message) {
          buses.forEach((other) => {
            if (other === handlers) return;
            other.forEach((handler) => queueMicrotask(() => handler(message)));
          });
        },
        subscribe(handler) {
          handlers.add(handler);
          return () => handlers.delete(handler);
        },
      };
    };

    const held = new Map<string, number>();
    const locks: SwitchLocks = {
      async tryExclusive(name, task) {
        if (held.has(name)) return LOCK_UNAVAILABLE;
        held.set(name, 1);
        try {
          return await task();
        } finally {
          held.delete(name);
        }
      },
      async run(name, task) {
        held.set(name, (held.get(name) ?? 0) + 1);
        try {
          return await task();
        } finally {
          const left = (held.get(name) ?? 1) - 1;
          if (left <= 0) held.delete(name);
          else held.set(name, left);
        }
      },
      hold(name) {
        held.set(name, (held.get(name) ?? 0) + 1);
        return () => {
          const left = (held.get(name) ?? 1) - 1;
          if (left <= 0) held.delete(name);
          else held.set(name, left);
        };
      },
      heldNames: async () => [...held.keys()],
    };

    let round = 0;
    const tabs = ["tab-a", "tab-b"].map((tabId) => {
      const state = {
        blockers: [] as SwitchBlockReason[],
        frozen: false,
        commits: 0,
      };
      const coordinator = createAccountSwitchCoordinator<Payload>({
        tabId,
        bus: makeBus(),
        locks,
        getSessionId: () => "session-1",
        isSessionCurrent: () => true,
        getBlockers: () => [...state.blockers],
        freeze: () => {
          state.frozen = true;
        },
        unfreeze: () => {
          state.frozen = false;
        },
        onCommitted: () => {
          state.commits++;
          state.frozen = false;
        },
        onUnknown: () => {
          state.frozen = false;
        },
        isDefiniteFailure: (err) => err instanceof Error && err.message === "403",
        createId: () => `sw-${++round}`,
        replyTimeoutMs: 20,
        settleGraceMs: 5,
      });
      const stop = coordinator.start();
      coordinator.updatePresence("session-1");
      return { tabId, state, coordinator, stop };
    });

    return { tabs, cleanup: () => tabs.forEach((t) => t.stop()) };
  }

  it("never executes switch while any live tab is dirty/saving and never leaves tabs permanently frozen", async () => {
    type Action =
      | { kind: "setBlockers"; tab: 0 | 1; blockers: SwitchBlockReason[] }
      | { kind: "switch"; tab: 0 | 1; fail: boolean };

    const actionArb: fc.Arbitrary<Action> = fc.oneof(
      fc.record({
        kind: fc.constant("setBlockers" as const),
        tab: fc.constantFrom<0 | 1>(0, 1),
        blockers: fc.subarray<SwitchBlockReason>(["dirty", "saving"]),
      }),
      fc.record({
        kind: fc.constant("switch" as const),
        tab: fc.constantFrom<0 | 1>(0, 1),
        fail: fc.boolean(),
      }),
    );

    await fc.assert(
      fc.asyncProperty(fc.array(actionArb, { minLength: 1, maxLength: 8 }), async (actions) => {
        const world = createWorld();
        try {
          for (const action of actions) {
            if (action.kind === "setBlockers") {
              world.tabs[action.tab]!.state.blockers = action.blockers;
              continue;
            }
            const anyBlocked = world.tabs.some((t) => t.state.blockers.length > 0);
            let taskRuns = 0;
            const res = await world.tabs[action.tab]!.coordinator.initiate(async () => {
              taskRuns++;
              if (action.fail) throw new Error("403");
              return { token: "next" };
            });

            // Never run the switch task if ANY live tab had blockers.
            if (anyBlocked) {
              expect(taskRuns).toBe(0);
              expect(res.status).toBe("blocked");
            } else {
              expect(taskRuns).toBe(1);
              expect(res.status).toBe(action.fail ? "failed" : "committed");
            }

            // Flush microtasks/timers for peer broadcast delivery.
            await new Promise((resolve) => setTimeout(resolve, 0));
            if (res.status === "committed") {
              // On commit, initiator caller applies the returned payload; every peer must have received onCommitted and unfrozen.
              world.tabs[action.tab]!.state.frozen = false;
            }
            for (const tab of world.tabs) {
              expect(tab.state.frozen).toBe(false);
            }
          }
        } finally {
          world.cleanup();
        }
      }),
      { numRuns: 30 },
    );
  });
});
