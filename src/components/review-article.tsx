import { useMemo, type ReactNode } from "react"
import { Card, Table } from "@astryxdesign/core"
import { proportional, pixel, type TableColumn } from "@astryxdesign/core/Table"

import type { TradingReview } from "@/data/trading-reviews"
import { parseFill, type ReviewFill } from "@/components/review-fill-parse"

export type ReviewPieces = {
  ticker: string
  metaPairs: { label: string; value: string; hasFill: boolean }[]
  amounts: { text: string; tone: "profit" | "loss" | "zero" }[]
  pnlNoteHtml: string
  pnlExtraHtml: string
  fills: ReviewFill[]
  restHtml: string
}

const TONE_COLOR: Record<string, string> = {
  profit: "#2B7745",
  loss: "#AD3533",
  zero: "var(--muted-foreground)",
}

/** 沿用已定稿复盘 HTML 作为数据来源；展示层从标记字段读取成交明细。 */
export function parseReviewBody(body: string): ReviewPieces {
  const doc = new DOMParser().parseFromString(body, "text/html")
  const header = doc.querySelector("header.article-header")
  const ticker = header?.querySelector("h1")?.textContent?.trim() ?? ""
  // 同一个源字段只解析一次：只有 JSON 合法且五个字段均为非空文本时，
  // 才把该字段移出属性卡并生成成交行；解析失败或字段缺失时保留原始标签与完整值。
  const fills: ReviewFill[] = []
  const metaPairs = [...(header?.querySelectorAll(".trade-meta > div") ?? [])].map((pair) => {
    const dd = pair.querySelector("dd")
    const fill = parseFill(dd?.getAttribute("data-fill") ?? null)
    if (fill) fills.push(fill)
    return {
      label: pair.querySelector("dt")?.textContent?.trim() ?? "",
      value: dd?.innerHTML ?? "",
      // 仅当成交行已完整生成时才把字段移出属性卡。
      hasFill: fill !== null,
    }
  })
  const pnlSection = doc.querySelector('section[aria-labelledby="pnl-title"]')
  const amounts = [...(pnlSection?.querySelectorAll("dd.amount") ?? [])].map((dd) => ({
    text: dd.textContent?.trim() ?? "",
    tone: (dd.className.match(/is-(profit|loss|zero)/)?.[1] ?? "zero") as "profit" | "loss" | "zero",
  }))
  const pnlNote = pnlSection?.querySelector("p.muted") ?? null

  // 保留盈亏小节里除 strip 与注释外的内容（作者解读）。
  const pnlClone = pnlSection?.cloneNode(true) as HTMLElement | null
  pnlClone?.querySelector("dl.pnl-strip")?.remove()
  pnlClone?.querySelector("p.muted")?.remove()
  const pnlNoteHtml = pnlNote?.outerHTML ?? ""
  const pnlExtraHtml = (pnlClone?.innerHTML ?? "").replace(/<h2[\s\S]*?<\/h2>/i, "")

  // 其余章节保持原样；页头与盈亏小节由展示层重建。
  const bodyClone = doc.body.cloneNode(true) as HTMLElement
  bodyClone.querySelector("header.article-header")?.remove()
  bodyClone.querySelector('section[aria-labelledby="pnl-title"]')?.remove()
  const restHtml = bodyClone.innerHTML

  return { ticker, metaPairs, amounts, pnlNoteHtml, pnlExtraHtml, fills, restHtml }
}

type PnlRow = {
  id: string
  realized?: { text: string; tone: "profit" | "loss" | "zero" }
  r?: { text: string; tone: "profit" | "loss" | "zero" }
}

type MetaRow = {
  id: string
  label: string
  value: string
}

/**
 * 复盘正文：标题与出场日期 → 盈亏圆角表 → 交易属性圆角表 → 成交明细圆角表 → 原文图表与分析。
 * 金额与 R 直接使用复盘原值；旧格式、内联附注与图片链接保持原样。
 */
export function ReviewArticle({
  review,
  tocSlot,
  titleAction,
  bodyClassName = "",
}: {
  review: TradingReview
  tocSlot?: ReactNode
  titleAction?: ReactNode
  bodyClassName?: string
}) {
  const pieces = useMemo(() => parseReviewBody(review.body), [review.body])
  const pnlRows: PnlRow[] =
    pieces.amounts.length > 0
      ? [{ id: "pnl", realized: pieces.amounts[0], r: pieces.amounts[1] }]
      : []

  const pnlColumns: TableColumn<PnlRow>[] = [
    {
      key: "realized",
      header: "已实现盈亏",
      width: proportional(1),
      renderCell: (row) => (
        <span
          className="review-pnl-value"
          style={{ color: row.realized ? TONE_COLOR[row.realized.tone] : undefined }}
        >
          {row.realized?.text ?? "—"}
        </span>
      ),
    },
    {
      key: "r",
      header: "R 倍数",
      width: proportional(1),
      renderCell: (row) => (
        <span
          className="review-pnl-value"
          style={{ color: row.r ? TONE_COLOR[row.r.tone] : undefined }}
        >
          {row.r?.text ?? "—"}
        </span>
      ),
    },
  ]

  const metaRows: MetaRow[] = pieces.metaPairs
    .filter((pair) => !pair.hasFill)
    .map((pair, index) => ({
      id: `meta-${index}-${pair.label}`,
      label: pair.label,
      value: pair.value,
    }))

  const metaColumns: TableColumn<MetaRow>[] = [
    {
      key: "label",
      header: "字段",
      width: proportional(1, { minWidth: 110 }),
      renderCell: (row) => <span className="text-muted-foreground">{row.label}</span>,
    },
    {
      key: "value",
      header: "值",
      width: proportional(2, { minWidth: 160 }),
      renderCell: (row) => (
        <span
          className="review-meta-value"
          dangerouslySetInnerHTML={{ __html: row.value }}
        />
      ),
    },
  ]

  const fillColumns: TableColumn<ReviewFill & { id: string }>[] = [
    {
      key: "time",
      header: "成交时间",
      width: proportional(2, { minWidth: 170 }),
      renderCell: (row: ReviewFill) => <span className="review-fill-time">{row.time}</span>,
    },
    { key: "stage", header: "阶段", width: pixel(100), renderCell: (row: ReviewFill) => row.stage },
    { key: "action", header: "动作", width: pixel(80), renderCell: (row: ReviewFill) => row.action },
    {
      key: "qty",
      header: "数量",
      width: pixel(90),
      align: "end" as const,
      renderCell: (row: ReviewFill) => row.qty,
    },
    {
      key: "price",
      header: "成交价",
      width: pixel(120),
      align: "end" as const,
      renderCell: (row: ReviewFill) => row.price,
    },
  ]

  return (
    <article className={`trading-review reading-prose min-w-0 overflow-x-clip ${bodyClassName}`}>
      <p className="reading-kicker">交易复盘</p>
      <div className="flex items-start justify-between gap-3">
        <h1 className="reading-title min-w-0 flex-1">{pieces.ticker || review.title}</h1>
        {titleAction ? <div className="shrink-0 pt-1">{titleAction}</div> : null}
      </div>
      <p className="reading-meta">出场 {review.exitDate}</p>
      {tocSlot}
      <section aria-labelledby="pnl-title" className="review-pnl">
        <h2 id="pnl-title">盈亏</h2>
        {pnlRows.length ? (
          <Card data-review-table="pnl">
            <Table
              aria-label="盈亏"
              data={pnlRows}
              columns={pnlColumns}
              idKey="id"
              density="balanced"
              dividers="rows"
              textOverflow="wrap"
            />
          </Card>
        ) : null}
        {pnlRows.length && (pieces.pnlNoteHtml || pieces.pnlExtraHtml) ? (
          <div className="mt-3 space-y-2">
            {pieces.pnlNoteHtml ? <div dangerouslySetInnerHTML={{ __html: pieces.pnlNoteHtml }} /> : null}
            {pieces.pnlExtraHtml ? <div dangerouslySetInnerHTML={{ __html: pieces.pnlExtraHtml }} /> : null}
          </div>
        ) : null}
      </section>
      {metaRows.length ? (
        <section aria-label="交易属性" className="review-meta mt-6">
          <Card data-review-table="meta">
            <Table
              aria-label="交易属性"
              data={metaRows}
              columns={metaColumns}
              idKey="id"
              density="balanced"
              dividers="rows"
              verticalAlign="top"
              textOverflow="wrap"
            />
          </Card>
        </section>
      ) : null}
      {pieces.fills.length ? (
        <section aria-label="成交明细" className="review-fills">
          <h2>成交明细</h2>
          <Card data-review-table="fills">
            <Table
              aria-label="成交明细"
              data={pieces.fills.map((fill, index) => ({ ...fill, id: `fill-${index}` }))}
              columns={fillColumns}
              idKey="id"
              density="balanced"
              dividers="rows"
              textOverflow="wrap"
            />
          </Card>
        </section>
      ) : null}
      <div dangerouslySetInnerHTML={{ __html: pieces.restHtml }} />
    </article>
  )
}
