import { ok } from "node:assert/strict";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

// 线路9（2026-12-05 新增）= tk1688，OpenAI 兼容 gpt-image-2.6；带参考图走 multipart edits，只返回 url，由网关下载。
const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const provider = read("src-tauri/src/image_provider.rs");
ok(provider.includes('const LINE9_API_URL: &str = "https://api.tk1688.com/v1/images/generations";'), "线路9应使用 tk1688 generations 接口");
ok(provider.includes('const LINE9_EDIT_API_URL: &str = "https://api.tk1688.com/v1/images/edits";'), "线路9参考图应走 tk1688 edits 接口");
ok(provider.includes('const LINE9_MODEL: &str = "gpt-image-2.6";'), "线路9模型应为 gpt-image-2.6");
ok(provider.includes('const LINE9_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE9_API_KEY"];'), "线路9应读取 IMAGE_2_LINE9_API_KEY");
ok(read("src-tauri/src/gateway_bin/gateway/generation/permits.rs").includes('read_limit_env("GATEWAY_GENERATION_LINE9_LIMIT", 6)'), "线路9默认并发应为 6");
const billing = read("src-tauri/src/api_key_billing.rs");
ok(billing.includes('"line9" => Ok(ApiKeyBillingConfig') && billing.includes("https://api.tk1688.com/v1/dashboard/billing/usage"), "线路9余额应读取 tk1688 billing 接口");
const balance = read("src/lib/balance.ts");
ok(balance.includes('{ id: "line9", name: "线路9（tk1688）", consoleUrl: "https://tk1688.com", balanceMode: "api_key", supported: true }'), "余额监控应有线路9");
ok(!balance.includes("token="), "余额页控制台链接不应带账号 token");
ok(read("supabase/migrations/20261205_add_generation_line9.sql").includes("'line9'"), "生图记录约束应允许 line9");

console.log("line9 tk1688 contract: OK");
