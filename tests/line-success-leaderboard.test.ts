import { ok } from "node:assert/strict";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const dispatch = read("src-tauri/src/gateway_bin/gateway/generation/dispatch.rs");
const stats = read("src-tauri/src/gateway_bin/gateway/queries/stats.rs");
const state = read("src-tauri/src/gateway_bin/gateway/configuration/state.rs");
const monitor = read("src/components/admin/AdminGatewayMonitor.tsx");
const leaderboard = read("src/components/admin/gateway/LineSuccessLeaderboard.tsx");
const client = read("src/lib/gateway-stats.ts");

ok(dispatch.includes(".line_stats") && dispatch.includes(".record(line.as_str(), latency_ms"),
  "每次派单结束都要记入线路成功率统计");
ok(state.includes('gateway_state_file_path("line-stats.json")'), "成功率统计要持久化到状态目录");
ok(stats.includes("line_stats: LineStatsSnapshot") && stats.includes("state.line_stats.snapshot"),
  "网关监控接口要返回线路成功率排行");
ok(client.includes("line_stats?:"), "前端类型要兼容没有 line_stats 的旧网关");
ok(monitor.includes("<LineSuccessLeaderboard stats={stats} />"), "后台网关监控要显示成功率排行榜");
ok(leaderboard.includes("线路成功率排行榜") && leaderboard.includes("success_rate"), "排行榜按成功率展示");
console.log("线路成功率排行榜契约检查通过");
