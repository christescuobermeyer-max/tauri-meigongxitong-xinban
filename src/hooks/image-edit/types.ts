import type { EditHistory } from "../../lib/image-edit/canvas-geometry";
import type { ImageEditKind, ImageEditBatchEntry } from "../../lib/image-edit/types";
import type { AssetKind, GenerationItem, GenerationLine, Platform, PlatformSpec, UploadedImage } from "../../types";

export interface EditSnapshot {
  shopName: string;
  platform: Platform;
  currentPlatform: PlatformSpec;
  generationLine: GenerationLine;
  instruction: string;
}

export interface Entry {
  selection?: { id?: string; result?: boolean; useGuide?: boolean };
  images: UploadedImage[];
  referenceImages: UploadedImage[];
  instruction: string;
  item: GenerationItem;
  lastSuccess?: GenerationItem;
  batchEntries: ImageEditBatchEntry[];
  batchSnapshot?: EditSnapshot & { images: UploadedImage[]; references: UploadedImage[] };
  edits: Record<string, EditHistory>;
}

export type Entries = Record<ImageEditKind, Entry>;

export interface Options {
  generationLine: GenerationLine;
  onToast: (message: string, tone: "error" | "info" | "success") => void;
  onRecordHistory: (kind: AssetKind, item: GenerationItem, shopName: string, platform: Platform) => void;
}
