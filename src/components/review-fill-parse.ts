// 复盘成交标记的单一解析入口：JSON 非法或任一字段为空时返回 null，
// 展示层据此保留原始记录而不是隐藏它。
export type ReviewFill = {
  time: string
  stage: string
  action: string
  qty: string
  price: string
}

const FILL_FIELDS: (keyof ReviewFill)[] = ["time", "stage", "action", "qty", "price"]

export function parseFill(rawText: string | null): ReviewFill | null {
  if (!rawText) return null
  let raw: unknown
  try {
    raw = JSON.parse(rawText)
  } catch {
    return null
  }
  if (!raw || typeof raw !== "object") return null
  const fill = raw as Record<string, unknown>
  if (!FILL_FIELDS.every((field) => typeof fill[field] === "string" && (fill[field] as string).trim() !== "")) {
    return null
  }
  return {
    time: fill.time as string,
    stage: fill.stage as string,
    action: fill.action as string,
    qty: fill.qty as string,
    price: fill.price as string,
  }
}
