// 错误只按类别选择固定文案，不能把上游原文或解析异常拼回界面。
export function serviceError(detail: unknown, status?: number): Error {
  const text = detail instanceof Error ? detail.message : String(detail);
  if (/该邮箱已被注册/.test(text)) return new Error("该邮箱已被注册，请换一个邮箱");
  if (/不能删除当前正在使用的管理员账号/.test(text)) return new Error("不能删除当前正在使用的管理员账号");
  if (/账号已被停用/.test(text)) return new Error("账号已被停用，请联系管理员");
  if (status === 401 || /登录态|重新登录/.test(text)) return new Error("登录态已失效，请重新登录");
  if (status === 403 || /仅管理员|权限不足/.test(text)) return new Error("当前账号没有操作权限，请联系管理员");
  if (status === 413) return new Error("上传内容过大，请缩小图片或分批提交");
  if (status === 429 || /限流|请求较多|rate.limit|too many requests|\b429\b/i.test(text))
    return new Error("请求较多，请稍后再试");
  if (/未识别到单店点餐页/.test(text)) return new Error("未识别到单店点餐页，请框选一家店的店名和商品区域");
  if (/可识别内容不足|未返回有效分析/.test(text)) return new Error("云端识图未返回有效分析，可先手动编辑，避免重复提交");
  if (/审核|content.policy|moderation|guardrails|safety/i.test(text))
    return new Error("内容未通过审核，请调整图片或描述");
  if (status === 504 || /超时|timeout|timed out|任务状态|历史记录/i.test(text))
    return new Error("未能确认任务结果，请先查看历史记录，避免重复提交");
  if (/未配置|额度不足|余额不足|quota|联系管理员/i.test(text))
    return new Error("服务暂不可用，请联系管理员");
  if (/尺寸|格式不支持|编码无效/.test(text)) return new Error("图片格式或尺寸不支持，请重新选择图片");
  if (/过长|分批整理/.test(text)) return new Error("内容过长，请缩小范围或分批整理");
  if (/未识别|没有从截图|没有从文字/.test(text)) return new Error("未识别到有效信息，请检查输入内容");
  if (/菜单整理失败/.test(text)) return new Error("菜单整理失败，请检查菜单内容后重试");
  if (/产品名称整理失败/.test(text)) return new Error("产品名称整理失败，请检查输入内容");
  if (/数据识别失败/.test(text)) return new Error("数据识别失败，请检查截图后重试");
  if (/品牌文案生成失败/.test(text)) return new Error("品牌文案生成失败，请稍后重试");
  if (/生图失败/.test(text)) return new Error("生图失败，请稍后再试");
  if (status === 400) return new Error("提交内容不符合要求，请检查后重试（400）");
  return new Error(status ? `请求失败（${status}），请稍后重试` : "服务暂不可用，请稍后重试");
}

// 成功文案也可能夹带服务自述。只检查系统生成的文字，不改用户输入、图片或请求参数。
export function hasModelName(text: string): boolean {
  const normalized = text.normalize("NFKC").replace(/[\s_\u200b-\u200d\uFEFF‐‑–—-]/g, "");
  return /gemini|flashlite|gptimage|chatgpt|\bgpt\b|image2(?:\.\d+)?(?:flare)?\b|gpt\d|openai|deepseek|claude|qwen|seedream|seedance|nanobanana|(?:模型名称|模型名|model)[:=]/i.test(normalized);
}

export function checkGeneratedText<T>(value: T): T {
  if (hasModelName(JSON.stringify(value) ?? ""))
    throw new Error("生成内容包含无关信息，请检查输入后重试");
  return value;
}

export async function readServiceJson<T>(response: Response): Promise<T> {
  if (!response.ok) throw serviceError("", response.status);
  try {
    return await response.json() as T;
  } catch {
    throw new Error("服务返回的数据格式异常，请稍后重试");
  }
}
