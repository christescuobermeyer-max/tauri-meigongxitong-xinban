import { useEffect, useState } from "react";
import { PLATFORMS, getPlatform } from "../lib/platforms";
import { buildThreePieceShowcase, type ShowcaseSources } from "../lib/three-piece-showcase-files";
import type { Platform } from "../types";
import { IconClose, IconDownload } from "./Icons";
import "../styles/three-piece-showcase.css";

interface Props {
  shopName: string;
  sources: ShowcaseSources;
  onClose: () => void;
  /** 下载时重新按 2 倍分辨率排版，保存高清原图 */
  onDownload: (platform: Platform) => Promise<void>;
}

export default function ThreePieceShowcaseDialog({ shopName, sources, onClose, onDownload }: Props) {
  const [platform, setPlatform] = useState<Platform>("meituan");
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setPreview(null);
    setError(null);
    buildThreePieceShowcase(shopName, getPlatform(platform), sources).then(
      (dataUrl) => { if (active) setPreview(dataUrl); },
      (reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : String(reason)); }
    );
    return () => { active = false; };
  }, [shopName, platform, sources]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function download() {
    if (!preview || saving) return;
    setSaving(true);
    try {
      await onDownload(platform);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="dialog-mask" onClick={onClose}>
      <div
        className="dialog showcase-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="showcase-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dialog__head">
          <strong id="showcase-dialog-title">排版预览</strong>
          <div className="showcase-dialog__head-actions">
            <div className="segmented" role="group" aria-label="展示平台">
              {PLATFORMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="segmented__item"
                  data-active={platform === item.id}
                  onClick={() => setPlatform(item.id as Platform)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button className="btn btn--ghost btn--sm" type="button" onClick={onClose} aria-label="关闭">
              <IconClose style={{ width: 13, height: 13 }} />
            </button>
          </div>
        </div>
        <div className="showcase-dialog__body">
          {preview ? (
            <img className="showcase-dialog__image" src={preview} alt="三件套排版展示图" />
          ) : (
            <p className={error ? "showcase-dialog__status showcase-dialog__status--error" : "showcase-dialog__status"}>
              {error ? `排版失败：${error}` : "正在排版…"}
            </p>
          )}
        </div>
        <div className="dialog__foot showcase-dialog__foot">
          <span className="showcase-dialog__hint">展示图在本机排版，不调用 AI，不扣费</span>
          <button className="btn btn--ghost" type="button" onClick={onClose}>
            关闭
          </button>
          <button className="btn btn--primary" type="button" onClick={() => void download()} disabled={!preview || saving}>
            <IconDownload style={{ width: 14, height: 14 }} />
            {saving ? "保存中…" : "下载展示图"}
          </button>
        </div>
      </div>
    </div>
  );
}
