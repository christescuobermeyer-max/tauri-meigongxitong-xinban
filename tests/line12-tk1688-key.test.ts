import { ok } from "node:assert/strict";
import { readProjectFile } from "./helpers/source-tree.mjs";

// 线路12（2026-12-09 新增）= 域名同线路9 tk1688，独立 API Key，模型 gpt-image-2.6-flare，并发 8。
const read = (path: string) => readProjectFile(new URL(`../${path}`, import.meta.url), "utf8");
const provider = read("src-tauri/src/image_provider.rs");

ok(provider.includes('const LINE12_MODEL: &str = "gpt-image-2.6-flare";'), "线路12模型应为 gpt-image-2.6-flare");
ok(provider.includes('const LINE12_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE12_API_KEY"];'), "线路12应读取 IMAGE_2_LINE12_API_KEY");
ok(/ImageApiLine::Line12 => ImageProvider \{\s+api_url: LINE9_API_URL,\s+edit_api_url: Some\(LINE9_EDIT_API_URL\),\s+model: LINE12_MODEL,/.test(provider), "线路12应沿用线路9的接口");
ok(read("src-tauri/src/gateway_bin/gateway/generation/permits.rs").includes('read_limit_env("GATEWAY_GENERATION_LINE12_LIMIT", 8)'), "线路12默认并发应为 8");
ok(read("src-tauri/src/gateway_bin/gateway/generation/retry_policy.rs").includes('&["line9", "line10", "line11", "line12"], // tk1688'), "线路12和线路9/10/11同属 tk1688，失败时整组排除");
const billing = read("src-tauri/src/api_key_billing.rs");
ok(billing.includes('"line12" => Ok(ApiKeyBillingConfig') && billing.includes("TK1688_LINE12_API_KEY_ENV_KEYS"), "线路12余额应用自己的 Key 查 tk1688 billing");
ok(read("src/lib/balance.ts").includes('{ id: "line12", name: "线路12（tk1688）", consoleUrl: "https://tk1688.com", balanceMode: "api_key", supported: true }'), "余额监控应有线路12");
ok(read("supabase/migrations/20261209_add_generation_line12.sql").includes("'line12'"), "生图记录约束应允许 line12");

console.log("line12 tk1688 key contract: OK");
