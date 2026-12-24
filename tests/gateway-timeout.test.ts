import { rejects, doesNotMatch, match } from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/lib/desktop/gateway.ts", import.meta.url), "utf8")
  .replace('"../service-messages"', JSON.stringify(new URL("../src/lib/service-messages.ts", import.meta.url).href))
  .replace('import { supabase } from "../supabase";', 'const supabase = {auth: {getSession: async () => ({data: {session: {access_token: "test-token"}}})}};')
  .replace("import.meta.env?.VITE_BACKEND_GATEWAY_URL", '"https://gateway.invalid"');
const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const gateway = await import(`data:text/javascript;base64,${Buffer.from(output).toString("base64")}`);
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
Object.assign(globalThis, { window: { setTimeout, clearTimeout }, fetch: async () => { throw new DOMException("aborted", "AbortError"); } });
try {
  await rejects(gateway.callBackendGateway("/api/generate-image", {}, { timeoutMs: 1 }), /请先查看历史记录/);
  await rejects(gateway.callBackendGateway("/api/menu-organize", {}, { timeoutMs: 1 }), /请求超过/);
  const raw = "unknown-engine-v99 Gemini 3.5 Flash Lite gpt-image-2.6";
  const hidden = /unknown-engine|gemini|gpt-image/i;
  for (const path of ["/api/generate-image", "/api/store-diagnosis", "/api/brand-story-generate-text",
    "/api/data-analysis-extract", "/api/product-names-organize", "/api/menu-organize", "/api/new-route"]) {
    for (const [status, body] of [
      [502, JSON.stringify({ error: raw })], [503, raw], [200, raw],
      [200, JSON.stringify({ error: { message: raw } })],
    ] as const) {
      globalThis.fetch = async () => new Response(body, { status });
      await rejects(gateway.callBackendGateway(path, {}), (error: Error) => {
        doesNotMatch(error.message, hidden);
        return true;
      });
    }
  }
  for (const [path, data] of [
    ["/api/brand-story-generate-text", { mainSlogan: raw }], ["/api/menu-organize", { menu: raw }],
    ["/api/data-analysis-extract", { metrics: raw }], ["/api/product-names-organize", { items: [{ name: raw }] }],
  ] as const) {
    globalThis.fetch = async () => new Response(JSON.stringify(data));
    await rejects(gateway.callBackendGateway(path, {}), /无关信息/);
  }
  for (const [status, detail, expected] of [
    [401, raw, /登录/], [429, raw, /请求较多/], [502, "content_policy " + raw, /审核/],
    [422, "未识别到单店点餐页 " + raw, /单店点餐页/],
  ] as const) {
    globalThis.fetch = async () => new Response(JSON.stringify({ error: detail }), { status });
    await rejects(gateway.callBackendGateway(status === 422 ? "/api/store-diagnosis" : "/api/generate-image", {}), (error: Error) => {
      match(error.message, expected);
      doesNotMatch(error.message, hidden);
      return true;
    });
  }
} finally {
  Object.assign(globalThis, { window: originalWindow, fetch: originalFetch });
}
console.log("生图超时提示保留结果不确定语义，避免重复提交");
