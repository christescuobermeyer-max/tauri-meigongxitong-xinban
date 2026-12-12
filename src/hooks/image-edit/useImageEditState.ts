import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { IMAGE_EDIT_KINDS, syncImageEditBatchEntries, applyImageEditBatchEntryUpdate, hasBusyImageEditBatchEntries, type ImageEditKind, type ImageEditMode } from "../../lib/image-edit";
import type { EditHistory } from "../../lib/image-edit/canvas-geometry";
import { emptyItem, isBusyStatus } from "../../lib/workspace-session";
import { getPlatform } from "../../lib/platforms";
import type { GenerationItem, Platform, UploadedImage } from "../../types";
import type { Entry, Entries } from "./types";

function createEntries(): Entries {
  const entries = {} as Entries;
  for (const kind of IMAGE_EDIT_KINDS) {
    entries[kind] = { images: [], referenceImages: [], instruction: "", item: emptyItem(kind), batchEntries: [], edits: {} };
  }
  return entries;
}

export function useImageEditState() {
  const [shopName, setShopName] = useState("");
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [mode, setMode] = useState<ImageEditMode>("single");
  const [activeKind, setActiveKind] = useState<ImageEditKind>("avatar");
  const [modeEntries, setModeEntries] = useState(() => ({ single: createEntries(), batch: createEntries() }));
  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);
  const loadingImport = useRef(false);
  const taskClaim = useRef(false);
  const entries = modeEntries[mode];
  const currentPlatform = platform ? getPlatform(platform) : null;
  const busy = submitting || Object.values(modeEntries).some((group) => Object.values(group).some((entry) =>
    isBusyStatus(entry.item.status) || hasBusyImageEditBatchEntries(entry.batchEntries)
  ));

  async function runTask(action: () => Promise<void>) {
    if (taskClaim.current || loadingImport.current || busy) return;
    taskClaim.current = true;
    setSubmitting(true);
    try {
      await action();
    } finally {
      taskClaim.current = false;
      setSubmitting(false);
    }
  }

  async function runImport(action: () => Promise<void>) {
    if (loadingImport.current || taskClaim.current || busy) return;
    loadingImport.current = true;
    setImporting(true);
    try {
      await action();
    } finally {
      loadingImport.current = false;
      setImporting(false);
    }
  }

  function updateEntry(kind: ImageEditKind, update: (entry: Entry) => Entry) {
    setModeEntries((previous) => ({ ...previous, [mode]: { ...previous[mode], [kind]: update(previous[mode][kind]) } }));
  }

  function patchEntry(kind: ImageEditKind, patch: Partial<Entry>) {
    updateEntry(kind, (entry) => ({ ...entry, ...patch }));
  }

  function setSelection(kind: ImageEditKind, selection: NonNullable<Entry["selection"]>) {
    updateEntry(kind, (entry) => ({ ...entry, selection: { ...entry.selection, ...selection } }));
  }

  function setImages(kind: ImageEditKind, images: UploadedImage[], continued?: { id: string; result: GenerationItem }) {
    if (taskClaim.current) return;
    updateEntry(kind, (entry) => {
      const changed = images.length !== entry.images.length || images.some((image, i) => image.id !== entry.images[i]?.id);
      const retained = new Set([...images, ...entry.referenceImages].map((image) => image.id));
      const batchEntries = mode === "batch" ? syncImageEditBatchEntries(kind, images, entry.batchEntries) : [];
      if (continued && mode === "batch") {
        const next = batchEntries.find((item) => item.sourceImageId === continued.id);
        if (next) next.lastSuccess = continued.result;
      }
      return {
        ...entry,
        images,
        ...(changed ? { selection: undefined, item: emptyItem(kind), lastSuccess: mode === "single" ? continued?.result : undefined } : {}),
        batchEntries,
        batchSnapshot: images.length ? entry.batchSnapshot : undefined,
        edits: Object.fromEntries(Object.entries(entry.edits).filter(([id]) => retained.has(id))),
      };
    });
  }

  function setReferenceImages(kind: ImageEditKind, referenceImages: UploadedImage[]) {
    if (taskClaim.current) return;
    updateEntry(kind, (entry) => ({
      ...entry, referenceImages,
      selection: entry.referenceImages.some((image) => entry.selection?.id === image.id) ? undefined : entry.selection,
      edits: Object.fromEntries(Object.entries(entry.edits).filter(([id]) => entry.images.some((image) => image.id === id) || referenceImages.some((image) => image.id === id))),
    }));
  }

  function setInstruction(kind: ImageEditKind, instruction: string) {
    patchEntry(kind, { instruction });
  }

  function setEdit(kind: ImageEditKind, imageId: string, edit: EditHistory) {
    updateEntry(kind, (entry) => ({ ...entry, edits: { ...entry.edits, [imageId]: edit } }));
  }

  function createBatchSetter(kind: ImageEditKind, sourceImageId: string): Dispatch<SetStateAction<GenerationItem>> {
    return (next) => {
      updateEntry(kind, (entry) => ({ ...entry, batchEntries: applyImageEditBatchEntryUpdate(entry.batchEntries, sourceImageId, next) }));
    };
  }

  return {
    shopName, setShopName, platform, setPlatform, mode, setMode, activeKind, setActiveKind, currentPlatform,
    entries, busy, importing, runImport, runTask, updateEntry, patchEntry, setImages, setSelection, setReferenceImages, setInstruction, setEdit, createBatchSetter,
  };
}
