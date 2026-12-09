import { useEffect, useState } from "react";
import {
  ASSET_LABEL,
} from "../../lib/admin-log-filters";
import type { GenerationLogRow } from "../../lib/supabase";

const PAGE_SIZE = 30;

interface Props {
  logs: GenerationLogRow[];
  page: number;
  totalPages: number;
  total: number;
  showAccountName: boolean;
  accountNameById: Record<string, string>;
  onPageChange: (page: number) => void;
}

export default function AdminGenerationLogList({
  logs,
  page,
  totalPages,
  total,
  showAccountName,
  accountNameById,
  onPageChange,
}: Props) {
  return (
    <>
      <LogList
        logs={logs}
        showAccountName={showAccountName}
        accountNameById={accountNameById}
      />
      {total > PAGE_SIZE && (
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={onPageChange}
        />
      )}
    </>
  );
}

export function getAdminGenerationPageSize() {
  return PAGE_SIZE;
}

function LogList({
  logs,
  showAccountName,
  accountNameById,
}: {
  logs: GenerationLogRow[];
  showAccountName: boolean;
  accountNameById: Record<string, string>;
}) {
  const [lightbox, setLightbox] = useState<{ url: string; alt: string } | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  if (logs.length === 0) return <div className="empty empty--inline">该筛选条件下无生图记录</div>;
  return (
    <div className="admin__logs">
      {lightbox && (
        <div
          className="admin__log-lightbox"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
        >
          <img
            className="admin__log-lightbox-image"
            src={lightbox.url}
            alt={lightbox.alt}
            onClick={(e) => e.stopPropagation()}
          />
          <button
            className="admin__log-lightbox-close"
            aria-label="关闭"
            onClick={() => setLightbox(null)}
          >
            ×
          </button>
        </div>
      )}
      {logs.map((log) => (
        <article key={log.id} className="admin__log">
          <button
            type="button"
            className="admin__log-thumb admin__log-thumb--contain admin__log-thumb--button"
            onClick={() => setLightbox({ url: log.oss_url, alt: log.shop_name })}
            aria-label={`查看大图：${log.shop_name}`}
          >
            <img
              className="admin__log-thumb-image admin__log-thumb-image--contain"
              src={log.oss_url}
              alt={log.shop_name}
              loading="lazy"
            />
          </button>
          <div className="admin__log-meta">
            <div className="admin__log-head">
              {showAccountName ? (
                <span className="badge" title={log.user_id}>
                  {accountNameById[log.user_id] ?? "未知账号"}
                </span>
              ) : null}
              <span className="badge" data-tone="info">{ASSET_LABEL[log.asset_kind] ?? log.asset_kind}</span>
              <span className="badge">{log.platform === "meituan" ? "美团" : "淘宝闪购"}</span>
              <span className="badge" data-tone={getGenerationLineTone(log.generation_line)}>
                {getGenerationLineLabel(log.asset_kind, log.generation_line)}
              </span>
            </div>
            <div className="admin__log-shop">{log.shop_name}</div>
            <div className="admin__log-finished">
              <span className="admin__log-finished-label">完成时间</span>
              <span className="admin__log-finished-value">{formatFullDateTime(log.created_at)}</span>
            </div>
            <div className="admin__log-finished">
              <span className="admin__log-finished-label">完成时长</span>
              <span className="admin__log-finished-value">{formatElapsed(log.elapsed_ms)}</span>
            </div>
            <a className="admin__log-url" href={log.oss_url} target="_blank" rel="noreferrer">
              {log.oss_url}
            </a>
          </div>
        </article>
      ))}
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (p: number) => void;
}) {
  return (
    <div className="admin__pagination">
      <span className="admin__pagination-info">
        共 {total} 条 · 第 {page} / {totalPages} 页
      </span>
      <div className="admin__pagination-actions">
        <button className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          ‹ 上一页
        </button>
        <button className="btn btn--ghost btn--sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          下一页 ›
        </button>
      </div>
    </div>
  );
}

function getGenerationLineTone(line: GenerationLogRow["generation_line"]) {
  if (line === "line1") return "warning";
  if (line === "line2") return "success";
  if (line === "line3") return "info";
  if (line === "line4") return "warning";
  if (line === "line5") return "info";
  if (line === "line6") return "info";
  if (line === "line7") return "info";
  if (line === "line8") return "info";
  if (line === "line9") return "info";
  if (line === "line10") return "info";
  if (line === "line11") return "info";
  if (line === "line12") return "info";
  return "success";
}

export function getGenerationLineLabel(
  kind: GenerationLogRow["asset_kind"],
  line: GenerationLogRow["generation_line"]
) {
  if (line === "line1") return "已移除线路";
  if (line === "line2") return "线路2";
  if (line === "line3") return "线路3";
  if (line === "line4") return "线路4";
  if (line === "line5") return "线路5";
  if (line === "line6") return "线路6";
  if (line === "line7") return "线路7";
  if (line === "line8") return "线路8";
  if (line === "line9") return "线路9";
  if (line === "line10") return "线路10";
  if (line === "line11") return "线路11";
  if (line === "line12") return "线路12";
  return kind === "picture_wall" ? "专用接口" : "未知线路";
}

function formatElapsed(ms: number | null): string {
  if (ms == null || ms <= 0) return "—";
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec} 秒`;
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return s === 0 ? `${m} 分钟` : `${m} 分 ${s} 秒`;
}

function formatFullDateTime(iso: string): string {
  if (!iso) return "未知";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}
