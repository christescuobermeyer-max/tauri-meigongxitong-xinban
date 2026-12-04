import { useState } from "react";
import type { AssetKind, GenerationItem, GenerationLine, Platform, UploadedImage } from "../types";
import { syncImagesWithOss } from "../lib/generation/session-state";
import { getAutoRetryAttempt, runWithAutoRetry } from "../lib/generation-retry";
import { resolveGenerationSize } from "../lib/generation-size";
import { resolveGeneratedArchiveUrl } from "../lib/oss-assets";
import { getPlatform } from "../lib/platforms";
import {
  applyProductBatchEntryUpdate,
  getProductBatchCompletedCount,
  hasBusyProductBatchEntries,
  type GenerationItemUpdate,
  type ProductBatchEntry,
} from "../lib/product-batch";
import { downloadProductBatchItem, downloadProductBatchItems } from "../lib/product-batch-download";
import {
  buildProductTablePrompt,
  parseProductTable,
  PRODUCT_NAMES_TEXT_LIMIT,
  PRODUCT_TABLE_MAX_ITEMS,
  toProductTableRows,
  type OrganizedProductName,
  type ProductTableNameMode,
  type ProductTableRow,
  type ProductTableSource,
} from "../lib/product-table";
import { callBackendGateway, generateArchivedImageWithLine, getBackendGatewayUrl } from "../lib/tauri";
import { safeFileName } from "../lib/utils";

interface Options {
  generationLine: GenerationLine;
  onToast: (message: string, tone: "error" | "info" | "success") => void;
  onRecordHistory: (kind: AssetKind, item: GenerationItem, shopName: string, platform: Platform) => void;
}

interface Snapshot {
  shopName: string;
  platform: Platform;
  generationLine: GenerationLine;
  nameMode: ProductTableNameMode;
  /** 参考设计风格图（OSS URL 或 base64），所有商品共用；没有则按菜名纯文字生成 */
  styleReference?: string;
}

function idleItem(status: GenerationItem["status"] = "idle"): GenerationItem {
  return { kind: "product", rawBase64: null, rawDataUrl: null, status };
}

// 表格里的每个商品对应一条结果；复用全店图的结果结构，便于共用下载逻辑。
function buildEntries(rows: ProductTableRow[], status: GenerationItem["status"] = "idle"): ProductBatchEntry[] {
  return rows.map((row, index) => ({
    sourceImageId: `row-${index}`,
    sourceName: row.category,
    productName: row.name,
    previewUrl: "",
    item: idleItem(status),
  }));
}

export default function useProductTableWorkspace({ generationLine, onToast, onRecordHistory }: Options) {
  const [shopName, setShopName] = useState("");
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [nameMode, setNameMode] = useState<ProductTableNameMode>("without");
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ProductTableRow[]>([]);
  const [entries, setEntries] = useState<ProductBatchEntry[]>([]);
  const [styleImages, setStyleImages] = useState<UploadedImage[]>([]);
  const [source, setSourceState] = useState<ProductTableSource>("table");
  const [namesText, setNamesText] = useState("");
  const [organizing, setOrganizing] = useState(false);

  const currentPlatform = platform ? getPlatform(platform) : null;
  const busy = hasBusyProductBatchEntries(entries);
  const completedCount = getProductBatchCompletedCount(entries);

  async function loadTable(file: File) {
    try {
      const parsed = await parseProductTable(await file.arrayBuffer());
      if (parsed.length > PRODUCT_TABLE_MAX_ITEMS) {
        onToast(`表格里有 ${parsed.length} 个商品，一次最多生成 ${PRODUCT_TABLE_MAX_ITEMS} 个，请拆分表格`, "error");
        return;
      }
      setFileName(file.name);
      setRows(parsed);
      setEntries(buildEntries(parsed));
      onToast(`已读取 ${parsed.length} 个商品`, "success");
    } catch (error: unknown) {
      onToast(error instanceof Error ? error.message : String(error), "error");
    }
  }

  // 切换名单来源时清空当前名单，避免表格读出的商品和输入框整理的商品混在一起
  function setSource(next: ProductTableSource) {
    if (busy || organizing || next === source) return;
    setSourceState(next);
    setFileName("");
    setRows([]);
    setEntries([]);
  }

  async function organizeNames() {
    if (busy || organizing) return;
    const text = namesText.trim();
    if (!text) {
      onToast("请先在输入框里粘贴产品名称", "error");
      return;
    }
    if (text.length > PRODUCT_NAMES_TEXT_LIMIT) {
      onToast(`产品名称文字最多 ${PRODUCT_NAMES_TEXT_LIMIT} 字，请分批整理`, "error");
      return;
    }
    if (!getBackendGatewayUrl()) {
      onToast("AI 整理产品名称需要连接云端网关", "error");
      return;
    }
    setOrganizing(true);
    try {
      const result = await callBackendGateway<{ items?: OrganizedProductName[] }>(
        "/api/product-names-organize",
        { text, shop_name: shopName.trim() },
        { timeoutMs: 120_000 }
      );
      const organized = toProductTableRows(result.items);
      setRows(organized);
      setEntries(buildEntries(organized));
      onToast(`AI 已整理出 ${organized.length} 个产品，请核对名称后再开始生成`, "success");
    } catch (error: unknown) {
      onToast(error instanceof Error ? error.message : String(error), "error");
    } finally {
      setOrganizing(false);
    }
  }

  function removeRow(sourceImageId: string) {
    const index = entries.findIndex((entry) => entry.sourceImageId === sourceImageId);
    if (index < 0) return;
    setRows((previous) => previous.filter((_, rowIndex) => rowIndex !== index));
    setEntries((previous) => previous.filter((entry) => entry.sourceImageId !== sourceImageId));
  }

  function updateEntry(sourceImageId: string, update: GenerationItemUpdate) {
    setEntries((previous) => applyProductBatchEntryUpdate(previous, sourceImageId, update));
  }

  function takeSnapshot(): Snapshot | null {
    if (!shopName.trim()) {
      onToast("请填写店铺名称", "error");
      return null;
    }
    if (!platform) {
      onToast("请先选择投放平台：美团或淘宝闪购", "error");
      return null;
    }
    return { shopName: shopName.trim(), platform, generationLine, nameMode };
  }

  // 风格图只上传一次 OSS，所有商品共用；没传风格图返回 undefined，上传失败返回 null
  async function resolveStyleReference(): Promise<string | undefined | null> {
    if (styleImages.length === 0) return undefined;
    try {
      const [styleImage] = await syncImagesWithOss(styleImages, setStyleImages);
      const reference = styleImage?.productOssUrl ?? styleImage?.productBase64;
      if (!reference) throw new Error("参考设计风格图上传状态异常，请重新上传后再试");
      return reference;
    } catch (error: unknown) {
      onToast(error instanceof Error ? error.message : String(error), "error");
      return null;
    }
  }

  async function runEntry(entry: ProductBatchEntry, snapshot: Snapshot) {
    const started = Date.now();
    const fileNameStem = `${safeFileName(snapshot.shopName)}-${safeFileName(entry.productName)}`;
    updateEntry(entry.sourceImageId, { ...idleItem("running"), generationLine: snapshot.generationLine });
    try {
      const result = await runWithAutoRetry({
        onAttempt: (attempt) =>
          updateEntry(entry.sourceImageId, (current) => ({ ...current, status: "running", errorMessage: undefined, attempt })),
        run: async () => {
          const response = await generateArchivedImageWithLine(
            {
              prompt: buildProductTablePrompt(
                snapshot.shopName,
                entry.productName,
                snapshot.platform,
                snapshot.nameMode === "with",
                Boolean(snapshot.styleReference)
              ),
              size: resolveGenerationSize("product", getPlatform(snapshot.platform), snapshot.generationLine),
              product_images: snapshot.styleReference ? [snapshot.styleReference] : [],
              api_line: "auto",
            },
            {
              asset_kind: "product",
              file_name_stem: fileNameStem,
              shop_name: snapshot.shopName,
              product_name: entry.productName,
              platform: snapshot.platform,
            }
          );
          return {
            rawBase64: response.image,
            rawDataUrl: response.imageDataUrl,
            generationLine: response.generationLine,
            archiveUrl: response.archiveUrl,
            archiveError: response.archiveError,
            historyRecorded: response.historyRecorded,
            historyError: response.historyError,
          };
        },
      });
      const remoteUrl = await resolveGeneratedArchiveUrl("product", result.rawBase64, fileNameStem, result);
      const item: GenerationItem = {
        kind: "product",
        rawBase64: result.rawBase64,
        rawDataUrl: result.rawDataUrl ?? `data:image/png;base64,${result.rawBase64}`,
        remoteUrl,
        status: "succeeded",
        generationLine: result.generationLine,
        elapsedMs: Date.now() - started,
        attempt: result.attempt,
        historyRecorded: result.historyRecorded,
        historyError: result.historyError,
        productName: entry.productName,
      };
      updateEntry(entry.sourceImageId, item);
      onRecordHistory("product", item, snapshot.shopName, snapshot.platform);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      const attempt = getAutoRetryAttempt(error);
      updateEntry(entry.sourceImageId, (current) => ({
        ...current,
        status: "failed",
        errorMessage: message,
        attempt: attempt ?? current.attempt,
      }));
    }
  }

  async function handleGenerate() {
    if (busy) return;
    if (rows.length === 0) {
      onToast(source === "text" ? "请先输入产品名称并点「AI 整理产品名称」" : "请先上传美团批量上架表格", "error");
      return;
    }
    const baseSnapshot = takeSnapshot();
    if (!baseSnapshot) return;
    const queued = buildEntries(rows, "queued");
    setEntries(queued);
    const styleReference = await resolveStyleReference();
    if (styleReference === null) {
      setEntries(buildEntries(rows));
      return;
    }
    const snapshot = { ...baseSnapshot, styleReference };
    onToast(
      `开始${source === "text" ? "按产品名单" : "按表格"}批量生成 ${queued.length} 张产品图${styleReference ? "（统一参考设计风格图）" : ""}，请耐心等待…`,
      "info"
    );
    for (const entry of queued) {
      await runEntry(entry, snapshot);
    }
    onToast("表格批量生成已结束", "success");
  }

  async function retry(sourceImageId: string) {
    const entry = entries.find((item) => item.sourceImageId === sourceImageId);
    const snapshot = takeSnapshot();
    if (!entry || !snapshot) return;
    const styleReference = await resolveStyleReference();
    if (styleReference === null) return;
    await runEntry(entry, { ...snapshot, styleReference });
  }

  async function download(sourceImageId: string) {
    if (!currentPlatform) return;
    await downloadProductBatchItem({ entries, sourceImageId, shopName, currentPlatform, onToast });
  }

  async function downloadAll() {
    if (!currentPlatform) {
      onToast("请先选择投放平台：美团或淘宝闪购", "error");
      return;
    }
    await downloadProductBatchItems({ entries, shopName, currentPlatform, onToast });
  }

  return {
    shopName,
    setShopName,
    platform,
    setPlatform,
    currentPlatform,
    nameMode,
    setNameMode,
    fileName,
    entries,
    styleImages,
    setStyleImages,
    busy,
    completedCount,
    loadTable,
    source,
    setSource,
    namesText,
    setNamesText,
    organizing,
    organizeNames,
    removeRow,
    handleGenerate,
    retry,
    download,
    downloadAll,
  };
}
