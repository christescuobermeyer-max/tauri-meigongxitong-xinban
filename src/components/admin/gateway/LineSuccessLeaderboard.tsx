import { useState } from "react";
import type { GatewayStatsResponse } from "../../../lib/gateway-stats";
import { formatLatency } from "../../../lib/line-health";

const RANK_BADGE = ["🥇", "🥈", "🥉"];

function formatRate(rate: number | null): string {
  return rate == null ? "—" : `${(rate * 100).toFixed(1)}%`;
}

export default function LineSuccessLeaderboard({ stats }: { stats: GatewayStatsResponse }) {
  const windows = stats.line_stats?.windows ?? [];
  const [windowKey, setWindowKey] = useState("today");
  const current = windows.find((w) => w.key === windowKey) ?? windows[0];
  const pausedLines = new Set((stats.paused_lines ?? []).map((line) => line.line));

  return (
    <div>
      <div
        className="section-heading"
        style={{ fontSize: 14, marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}
      >
        <span>线路成功率排行榜</span>
        {windows.map((w) => (
          <button
            key={w.key}
            className={`btn btn--sm ${w.key === current?.key ? "btn--primary" : "btn--ghost"}`}
            onClick={() => setWindowKey(w.key)}
          >
            {w.label}
          </button>
        ))}
      </div>
      {!current ? (
        <div className="meta-row" style={{ opacity: 0.7 }}>
          网关还没有成功率统计（需要更新网关到新版本）
        </div>
      ) : (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>排名</th>
                <th>线路</th>
                <th>成功率</th>
                <th>成功 / 派单</th>
                <th>平均出图耗时</th>
                <th>主要失败原因</th>
              </tr>
            </thead>
            <tbody>
              {current.rows.map((row, index) => {
                const ranked = row.success_rate != null;
                return (
                  <tr key={row.line} style={ranked ? undefined : { opacity: 0.55 }}>
                    <td>{ranked ? RANK_BADGE[index] ?? index + 1 : "—"}</td>
                    <td>
                      <strong>{row.line}</strong>
                      {pausedLines.has(row.line) ? (
                        <span className="badge badge--danger" style={{ marginLeft: 6 }}>已暂停</span>
                      ) : null}
                    </td>
                    <td><strong>{formatRate(row.success_rate)}</strong></td>
                    <td>{row.attempts === 0 ? "没有派单" : `${row.successes} / ${row.attempts}`}</td>
                    <td>{row.avg_success_ms == null ? "—" : formatLatency(row.avg_success_ms)}</td>
                    <td>
                      {row.failure_kinds.length === 0
                        ? "—"
                        : row.failure_kinds.slice(0, 3).map((k) => `${k.kind} ${k.count}`).join("，")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="meta-row" style={{ opacity: 0.7, marginTop: 6 }}>
            统计从 {current.since} 起（北京时间），每次派单算一次；换线重试的每一次也分别计入对应线路。
          </div>
        </>
      )}
    </div>
  );
}
