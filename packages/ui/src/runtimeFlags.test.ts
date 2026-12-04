import { assertEquals } from "jsr:@std/assert@1";
import { isAuthEnabled, isDemoDataRequested } from "./runtimeFlags.ts";

Deno.test("sign-in stays on in production even when the bypass flag is set", () => {
  assertEquals(isAuthEnabled({ PROD: true, VITE_AUTH_ENABLED: "false" }), true);
});

Deno.test("sign-in is on by default and off only for a development bypass", () => {
  assertEquals(isAuthEnabled({ PROD: false }), true);
  assertEquals(isAuthEnabled({ PROD: false, VITE_AUTH_ENABLED: "true" }), true);
  assertEquals(isAuthEnabled({ PROD: false, VITE_AUTH_ENABLED: "false" }), false);
});

Deno.test("demo data needs an explicit development flag", () => {
  assertEquals(isDemoDataRequested({ PROD: false }), false);
  assertEquals(isDemoDataRequested({ PROD: false, VITE_DEMO_DATA: "false" }), false);
  assertEquals(isDemoDataRequested({ PROD: false, VITE_DEMO_DATA: "true" }), true);
});

Deno.test("demo data never turns on in production builds", () => {
  assertEquals(isDemoDataRequested({ PROD: true, VITE_DEMO_DATA: "true" }), false);
});
