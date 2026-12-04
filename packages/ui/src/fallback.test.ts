import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { isDemoDataMode, setDemoDataMode, withFallback, withSingleFallback } from "./fallback.ts";

const DEMO_ROWS = ["demo"];
const LIVE_ROWS = ["live"];
const failing = (): Promise<string[]> => Promise.reject(new Error("db down"));

Deno.test("live mode: an empty result stays empty", async () => {
  setDemoDataMode(false);
  assertEquals(await withFallback(() => Promise.resolve([]), DEMO_ROWS, "patients"), []);
});

Deno.test("live mode: a failed list query is an error, not demo data", async () => {
  setDemoDataMode(false);
  await assertRejects(() => withFallback(failing, DEMO_ROWS, "patients"), Error, "db down");
});

Deno.test("live mode: a thrown single-record lookup reaches the caller", async () => {
  setDemoDataMode(false);
  await assertRejects(
    () => withSingleFallback(() => Promise.reject(new Error("not found")), "demo", "profile"),
    Error,
    "not found",
  );
});

Deno.test("demo mode: an empty or failed list falls back to demo rows", async () => {
  setDemoDataMode(true);
  assertEquals(await withFallback(() => Promise.resolve([]), DEMO_ROWS, "patients"), DEMO_ROWS);
  assertEquals(await withFallback(failing, DEMO_ROWS, "patients"), DEMO_ROWS);
  setDemoDataMode(false);
});

Deno.test("demo mode: live rows still win over demo rows", async () => {
  setDemoDataMode(true);
  assertEquals(await withFallback(() => Promise.resolve(LIVE_ROWS), DEMO_ROWS, "patients"), LIVE_ROWS);
  setDemoDataMode(false);
});

Deno.test("demo mode: a failed single lookup falls back", async () => {
  setDemoDataMode(true);
  assertEquals(
    await withSingleFallback(() => Promise.reject(new Error("db down")), "demo", "profile"),
    "demo",
  );
  setDemoDataMode(false);
});

Deno.test("demo mode is off until it is turned on", () => {
  setDemoDataMode(false);
  assertEquals(isDemoDataMode(), false);
  setDemoDataMode(true);
  assertEquals(isDemoDataMode(), true);
  setDemoDataMode(false);
});
