import { useEffect, useRef, useState } from "react";
import { analyze, cropScreenshot, loadScreenshot } from "../lib/store-diagnosis/analyze";
import { missing, topics, type Rect, type Report } from "../lib/store-diagnosis/model";

type Draft = { initial: Report; current: Report; history: Report[]; source: string };
export default function useStoreDiagnosisWorkspace() {
  const [image, setImage] = useState<HTMLCanvasElement>();
  const [draft, setDraft] = useState<Draft>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [selected, setSelected] = useState(0);
  const id = useRef(0);
  const identity = useRef("");
  const lock = useRef(false);
  useEffect(
    () => () => {
      id.current++;
    },
    [],
  );
  function reset(report: Report, source: string) {
    setDraft({ initial: report, current: report, history: [], source });
    setChecked(false);
    setDirty(false);
    setSelected(0);
  }
  function edit(current: Report) {
    if (!draft || lock.current) return;
    setDraft({ ...draft, current, history: [...draft.history.slice(-39), draft.current] });
    setChecked(false);
    setDirty(true);
  }
  function undo() {
    if (!draft?.history.length) return;
    setDraft({ ...draft, current: draft.history[draft.history.length - 1], history: draft.history.slice(0, -1) });
    setChecked(false);
    setDirty(true);
  }
  function cancel() {
    id.current++;
    lock.current = false;
    setBusy(false);
    setMessage("已停止等待，已发出的请求仍可能计费。");
  }
  function canReplace() {
    return !dirty || window.confirm("还有未保存的修改，确定放弃并换图吗？");
  }
  async function start(file?: File, crop?: Rect) {
    if (lock.current) return;
    if (!file && !crop && !window.confirm("重新分析会再次调用模型，可能计费。成功后将替换当前草稿，继续吗？"))
      return;
    const seq = ++id.current;
    const active = () => seq === id.current;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      let input = image;
      if (file || crop) {
        let key = "";
        if (file) {
          key = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))).join(
            ".",
          );
          if (!active()) return;
          if (key === identity.current && image) {
            setMessage("已保留这张图的草稿。如需再次调用，请点重新分析。");
            return;
          }
        }
        input = file ? await loadScreenshot(file) : cropScreenshot(image!, crop!);
        if (!active() || !canReplace()) return;
        identity.current = key;
        setImage(input);
        setDraft(undefined);
        setChecked(false);
        setDirty(false);
        setSelected(0);
        const needCrop = input.height > input.width * 3.1 || input.width > input.height * 0.92;
        setCropping(needCrop);
        if (needCrop) {
          setMessage("请框选一家店的店招到前几道菜，确认后才会识别。");
          return;
        }
      }
      if (!input) return;
      const result = await analyze(input, active);
      if (active()) reset(result.report, result.source);
    } catch (e) {
      if (active()) setMessage(e instanceof Error ? e.message : "分析未完成，请换一张清楚的截图");
    } finally {
      if (active()) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  function upload(files: File[]) {
    if (files.length !== 1) {
      setMessage("一次请只选一家店的一张截图");
      return;
    }
    if (files[0].size > 24 * 1024 * 1024) {
      setMessage("请选择 24 MB 内的截图");
      return;
    }
    void start(files[0]);
  }
  function manual() {
    reset({ storeName: "", items: topics.map((_, i) => missing(i)) }, "手动编辑");
    setMessage("");
  }
  return {
    image,
    draft,
    message,
    busy,
    dirty,
    checked,
    cropping,
    selected,
    upload,
    start,
    cancel,
    edit,
    undo,
    manual,
    setChecked,
    setCropping,
    setSelected,
    setMessage,
    markSaved: () => setDirty(false),
  };
}
