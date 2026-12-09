import { ok } from "node:assert/strict";
import { readProjectFile } from "./helpers/source-tree.mjs";

// 线路11（2026-12-07 新增）= 域名同线路9 tk1688，独立 API Key，模型 gpt-image-2.5，并发 8。
const read = (path: string) => readProjectFile(new URL(`../${path}`, import.meta.url), "utf8");
const provider = read("src-tauri/src/image_provider.rs");

ok(provider.includes('const LINE11_MODEL: &str = "gpt-image-2.5";'), "线路11模型应为 gpt-image-2.5");
ok(provider.includes('const LINE11_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE11_API_KEY"];'), "线路11应读取 IMAGE_2_LINE11_API_KEY");
ok(/ImageApiLine::Line11 => ImageProvider \{\s+api_url: LINE9_API_URL,\s+edit_api_url: Some\(LINE9_EDIT_API_URL\),\s+model: LINE11_MODEL,/.test(provider), "线路11应沿用线路9的接口");
ok(read("src-tauri/src/gateway_bin/gateway/generation/permits.rs").includes('read_limit_env("GATEWAY_GENERATION_LINE11_LIMIT", 8)'), "线路11默认并发应为 8");
ok(read("src-tauri/src/gateway_bin/gateway/generation/retry_policy.rs").includes('&["line9", "line10", "line11", "line12"], // tk1688'), "线路11和线路9/10同属 tk1688，失败时整组排除");
const billing = read("src-tauri/src/api_key_billing.rs");
ok(billing.includes('"line11" => Ok(ApiKeyBillingConfig') && billing.includes("TK1688_LINE11_API_KEY_ENV_KEYS"), "线路11余额应用自己的 Key 查 tk1688 billing");
ok(read("src/lib/balance.ts").includes('{ id: "line11", name: "线路11（tk1688）", consoleUrl: "https://tk1688.com", balanceMode: "api_key", supported: true }'), "余额监控应有线路11");
ok(read("supabase/migrations/20261207_add_generation_line11.sql").includes("'line11'"), "生图记录约束应允许 line11");

console.log("line11 tk1688 key contract: OK");
