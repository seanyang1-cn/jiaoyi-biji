import type { ClosedRow, Numeric, WinRateWindow } from "@/data/trading/snapshot"

export function formatNumber(value: Numeric, suffix = "", signed = false, digits = 2) {
  if (value === null) return "—"
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("非法数字")
  const rounded = Number(Math.abs(value).toFixed(digits))
  const sign = signed && rounded ? (value < 0 ? "−" : "+") : !signed && value < 0 && rounded ? "−" : ""
  return `${sign}${rounded.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}${suffix}`
}

export function formatQuantity(value: Numeric) {
  if (value === null) return "—"
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("非法数字")
  return value.toLocaleString("en-US", { maximumFractionDigits: 4 })
}

export function pnlTone(value: Numeric) {
  if (value === null) return ""
  const rounded = Number(Math.abs(value).toFixed(2))
  return rounded === 0 ? "is-zero" : value > 0 ? "is-profit" : "is-loss"
}

export type TradingTab = "positions" | "closed" | "stats" | "plans"

export function parseTradingTab(value: string | null | undefined): TradingTab {
  return value === "closed" || value === "stats" || value === "plans" ? value : "positions"
}

export function clampPageIndex(pageIndex: number, total: number, pageSize: number) {
  const last = Math.max(0, Math.ceil(total / pageSize) - 1)
  return Math.min(Math.max(0, pageIndex), last)
}

export function tradeDateParts(date: string | null, time: string | null | undefined) {
  if (!time) return { date: date || "—", time: null }
  return { date: time.slice(0, 10), time: time.slice(11, 16) }
}

export function orderClosed(rows: ClosedRow[]): ClosedRow[] {
  return [...rows].sort(
    (left, right) => right[7].localeCompare(left[7]) || left[9] - right[9],
  )
}

export function recentClosed(rows: ClosedRow[], count = 5): ClosedRow[] {
  return orderClosed(rows).slice(0, count)
}

export function windowRate(window: WinRateWindow): Numeric {
  const total = window.wins + window.losses
  return total ? (window.wins / total) * 100 : null
}

export function periodValue(value: string | Numeric, rowIndex: number, columnIndex: number) {
  if (columnIndex === 0) return String(value ?? "")
  if (rowIndex === 1 || rowIndex === 4) {
    return formatNumber(value === null ? null : typeof value === "number" ? value * 100 : NaN, "%")
  }
  const suffix = rowIndex === 2 || rowIndex === 3 ? " HKD" : rowIndex === 7 ? "R" : ""
  const signed = rowIndex === 2 || rowIndex === 3 || rowIndex === 7
  return formatNumber(value as Numeric, suffix, signed, rowIndex === 0 ? 0 : 2)
}

const htmlEntities: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
}

function decodeEntities(value: string) {
  return value.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => htmlEntities[entity] ?? entity)
}

export function extractHeadings(html: string): { id: string; text: string }[] {
  return [...html.matchAll(/<h2\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/gi)].map(
    ([, id, content]) => ({
      id,
      text: decodeEntities(content.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim(),
    }),
  )
}

export function reviewPath(episodeKey: string) {
  return `/trading/reviews/${encodeURIComponent(episodeKey)}`
}
