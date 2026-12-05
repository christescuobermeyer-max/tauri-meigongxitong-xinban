import { ok } from "node:assert/strict";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

// 线路10（2026-12-05 新增）= 域名、模型同线路9 tk1688，只是另一个 API Key，并发 8。
const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const provider = read("src-tauri/src/image_provider.rs");
ok(provider.includes('const LINE10_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE10_API_KEY"];'), "线路10应读取 IMAGE_2_LINE10_API_KEY");
ok(/ImageApiLine::Line10 => ImageProvider \{\s+api_url: LINE9_API_URL,\s+edit_api_url: Some\(LINE9_EDIT_API_URL\),\s+model: LINE9_MODEL,/.test(provider), "线路10应沿用线路9的接口和模型");
ok(read("src-tauri/src/gateway_bin/gateway/generation/permits.rs").includes('read_limit_env("GATEWAY_GENERATION_LINE10_LIMIT", 8)'), "线路10默认并发应为 8");
const billing = read("src-tauri/src/api_key_billing.rs");
ok(billing.includes('"line10" => Ok(ApiKeyBillingConfig') && billing.includes('TK1688_LINE10_API_KEY_ENV_KEYS'), "线路10余额应用自己的 Key 查 tk1688 billing");
ok(read("src/lib/balance.ts").includes('{ id: "line10", name: "线路10（tk1688）", consoleUrl: "https://tk1688.com", balanceMode: "api_key", supported: true }'), "余额监控应有线路10");
ok(read("supabase/migrations/20261205_add_generation_line10.sql").includes("'line10'"), "生图记录约束应允许 line10");

console.log("line10 tk1688 key contract: OK");
