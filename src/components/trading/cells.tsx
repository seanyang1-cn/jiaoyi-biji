import { Link } from "react-router-dom"

import type { Numeric } from "@/data/trading/snapshot"
import { reviewHref } from "@/data/trading-reviews/registry"
import { formatNumber, pnlTone, tradeDateParts } from "@/lib/trading"

export function TradeDate({ date, time }: { date: string | null; time: string | null | undefined }) {
  const parts = tradeDateParts(date, time)
  if (!parts.time) return <span>{parts.date}</span>
  return (
    <span>
      {parts.date}{" "}
      <span className="text-muted-foreground tabular-nums">{parts.time}</span>
    </span>
  )
}

export function Pnl({
  value,
  suffix,
  digits = 2,
}: {
  value: Numeric
  suffix: string
  digits?: number
}) {
  return (
    <span className={pnlTone(value)}>{formatNumber(value, suffix, true, digits)}</span>
  )
}

export function SymbolCell({ symbol, episodeKey }: { symbol: string; episodeKey: string }) {
  return (
    <span className="flex flex-col gap-0.5">
      <strong className="font-medium">{symbol}</strong>
      <span className="font-mono text-xs text-muted-foreground">{episodeKey}</span>
    </span>
  )
}

export function ReviewCell({ episodeKey }: { episodeKey: string }) {
  const href = reviewHref(episodeKey)
  return href ? (
    <Link className="underline-offset-4 hover:underline" to={href}>
      查看复盘
    </Link>
  ) : (
    <span className="text-muted-foreground">未复盘</span>
  )
}
