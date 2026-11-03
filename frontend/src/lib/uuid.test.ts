import { afterEach, expect, it } from "vitest";
import { randomId } from "./uuid";

afterEach(() => {
  delete (crypto as { randomUUID?: unknown }).randomUUID;
});

it("makes v4 UUIDs on plain http, where randomUUID is missing", () => {
  // Pages served from http://<nas-ip> are not a secure context.
  Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
  const id = randomId();
  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(randomId()).not.toBe(id);
});
