import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import {
  extractHeadings,
  clampPageIndex,
  formatNumber,
  formatQuantity,
  orderClosed,
  parseTradingTab,
  periodValue,
  pnlTone,
  recentClosed,
  reviewPath,
  tradeDateParts,
  windowRate,
} from "../src/lib/trading.ts"
import type { ClosedRow, WinRateWindow } from "../src/data/trading/snapshot.ts"
import { parseTradingSnapshot, parseTradingState } from "../src/data/trading/snapshot.ts"

const row = (episodeKey: string, exitDate: string, seq: number, realized: number | null = 1): ClosedRow => [
  episodeKey.split("-")[0],
  "LONG",
  10,
  11,
  1,
  realized,
  "2026-01-01",
  exitDate,
  1,
  seq,
  episodeKey,
]

test("formatNumber keeps missing values as dashes and matches source precision", () => {
  assert.equal(formatNumber(null), "—")
  assert.equal(formatNumber(0, " HKD", true), "0.00 HKD")
  assert.equal(formatNumber(-2, "R", true), "−2.00R")
  assert.equal(formatNumber(1234567.891, " HKD"), "1,234,567.89 HKD")
  assert.equal(formatNumber(45178.524022338, " HKD"), "45,178.52 HKD")
  assert.equal(formatNumber(null, " USD"), "—")
  assert.throws(() => formatNumber(Number.NaN))
})

test("quantities keep up to four decimals without padding", () => {
  assert.equal(formatQuantity(2.68), "2.68")
  assert.equal(formatQuantity(2.5), "2.5")
  assert.equal(formatQuantity(3), "3")
  assert.equal(formatQuantity(2.123456), "2.1235")
  assert.equal(formatQuantity(null), "—")
})

test("pnlTone treats rounded zero as zero", () => {
  assert.equal(pnlTone(0.001), "is-zero")
  assert.equal(pnlTone(0), "is-zero")
  assert.equal(pnlTone(0.02), "is-profit")
  assert.equal(pnlTone(-0.02), "is-loss")
  assert.equal(pnlTone(null), "")
})

test("closed order is exit date desc then original Seq asc without merging same-day trades", () => {
  const rows = [
    row("A-001", "2026-10-01", 7),
    row("B-001", "2026-10-02", 3),
    row("C-001", "2026-10-02", 1),
    row("D-001", "2026-09-01", 1),
  ]
  const ordered = orderClosed(rows)
  assert.deepEqual(
    ordered.map((item) => item[10]),
    ["C-001", "B-001", "A-001", "D-001"],
  )
  assert.deepEqual(
    rows.map((item) => item[10]),
    ["A-001", "B-001", "C-001", "D-001"],
  )
})

test("recent five is taken from the same ordered collection", () => {
  const rows = Array.from({ length: 8 }, (_, index) =>
    row(`T${index}-001`, `2026-10-0${index + 1}`, 1),
  )
  assert.deepEqual(
    recentClosed(rows).map((item) => item[10]),
    ["T7-001", "T6-001", "T5-001", "T4-001", "T3-001"],
  )
  assert.deepEqual(recentClosed([]), [])
})

test("win rate windows do not count break-even trades and handle empty sets", () => {
  const base: WinRateWindow = {
    key: "ytd",
    label: "年内",
    startDate: "2026-01-01",
    endDate: "2026-11-15",
    wins: 0,
    losses: 0,
    flat: 3,
    points: [],
    series: [],
  }
  assert.equal(windowRate(base), null)
  assert.equal(windowRate({ ...base, wins: 3, losses: 1 }), 75)
  assert.equal(windowRate({ ...base, wins: 1, losses: 2, flat: 4 }), (1 / 3) * 100)
})

test("period values keep null as a dash and format percentages and signed money", () => {
  assert.equal(periodValue("交易数", 0, 0), "交易数")
  assert.equal(periodValue(null, 0, 1), "—")
  assert.equal(periodValue(0, 0, 1), "0")
  assert.equal(periodValue(0.5123, 1, 1), "51.23%")
  assert.equal(periodValue(12.5, 2, 1), "+12.50 HKD")
  assert.equal(periodValue(-1.5, 3, 1), "−1.50 HKD")
  assert.equal(periodValue(0, 7, 1), "0.00R")
  assert.equal(periodValue(null, 4, 1), "—")
})

test("review headings come from h2 ids and decode entities", () => {
  const headings = extractHeadings(
    '<h2 id="pnl-title">盈亏</h2><h2 class="x" id="market-title">市场 &amp; 背景 <em>说明</em></h2>',
  )
  assert.deepEqual(headings, [
    { id: "pnl-title", text: "盈亏" },
    { id: "market-title", text: "市场 & 背景 说明" },
  ])
  assert.deepEqual(extractHeadings("<p>no heading</p>"), [])
})

test("review paths are site-internal and encode episode keys", () => {
  assert.equal(reviewPath("GLDM-004"), "/trading/reviews/GLDM-004")
  assert.equal(reviewPath("A/B"), "/trading/reviews/A%2FB")
})

test("closed page index clamps when data shrinks", () => {
  assert.equal(clampPageIndex(3, 62, 20), 3)
  assert.equal(clampPageIndex(3, 20, 20), 0)
  assert.equal(clampPageIndex(3, 3, 20), 0)
  assert.equal(clampPageIndex(0, 0, 20), 0)
  assert.equal(clampPageIndex(-1, 62, 20), 0)
})

test("tab parsing defaults invalid or missing values to positions", () => {
  assert.equal(parseTradingTab("positions"), "positions")
  assert.equal(parseTradingTab("closed"), "closed")
  assert.equal(parseTradingTab("stats"), "stats")
  assert.equal(parseTradingTab("bad"), "positions")
  assert.equal(parseTradingTab(null), "positions")
  assert.equal(parseTradingTab(""), "positions")
})

test("trade dates prefer Shanghai times and fall back to the ledger date", () => {
  assert.deepEqual(tradeDateParts("2026-10-01", "2026-10-02T14:13+08:00"), {
    date: "2026-10-02",
    time: "14:13",
  })
  assert.deepEqual(tradeDateParts("2026-10-01", null), { date: "2026-10-01", time: null })
  assert.deepEqual(tradeDateParts(null, undefined), { date: "—", time: null })
})

const validSnapshot = () => ({
  schemaVersion: 1,
  exportedAt: "2026-11-15 10:00:00",
  kpi: [1000, 1, null, 0],
  positions: [["AAA", "LONG", 10, 9, 9.5, 1.25, null, null]],
  closed: [["BBB", "SHORT", 8, 7.5, 0.5, 2.5, null, "2026-11-01", null, 1, "BBB-001"]],
  closedTimes: { "BBB-001": { entry: null, exit: "2026-11-01T10:00+08:00" } },
  period: [["指标", "全部"], ["交易数", 1]],
  dashboardMetrics: {
    stopNavLabel: "全部止损后净值 HKD",
    stopNav: "待补止损",
    latest: 1000,
    risk: null,
    missing: ["AAA"],
    crossed: [],
    wins: 1,
    losses: 0,
    flat: 0,
    winRateWindows: [
      {
        key: "ytd",
        label: "年内",
        startDate: "2026-01-01",
        endDate: "2026-11-15",
        wins: 1,
        losses: 0,
        flat: 0,
        points: [100],
        series: [{ key: "2026-11-01#1", date: "2026-11-01", order: 1, value: 100 }],
      },
    ],
  },
})

test("remainTotalR is optional, allows number/null and rejects strings", () => {
  assert.equal(parseTradingSnapshot(validSnapshot()).remainTotalR, undefined)
  assert.equal(parseTradingSnapshot({ ...validSnapshot(), remainTotalR: 0 }).remainTotalR, 0)
  assert.equal(parseTradingSnapshot({ ...validSnapshot(), remainTotalR: 12.5 }).remainTotalR, 12.5)
  assert.equal(parseTradingSnapshot({ ...validSnapshot(), remainTotalR: null }).remainTotalR, null)
  assert.throws(
    () => parseTradingSnapshot({ ...validSnapshot(), remainTotalR: "0" }),
    /remainTotalR/,
  )
})

test("snapshot parser preserves null fields from the Python output contract", () => {
  const snapshot = parseTradingSnapshot(validSnapshot())
  assert.equal(snapshot.closed[0][6], null)
  assert.equal(snapshot.closedTimes["BBB-001"].entry, null)
  assert.equal(snapshot.positions[0][6], null)
  assert.equal(snapshot.dashboardMetrics.risk, null)
})

test("snapshot parser rejects unsupported versions, missing fields and wrong types", () => {
  assert.throws(() => parseTradingSnapshot({ ...validSnapshot(), schemaVersion: 3 }), /不支持的快照版本/)
  const missing = validSnapshot()
  delete (missing as Record<string, unknown>).closedTimes
  assert.throws(() => parseTradingSnapshot(missing), /closedTimes/)
  const wrongKpi = { ...validSnapshot(), kpi: [1000, 1, "oops", 0] }
  assert.throws(() => parseTradingSnapshot(wrongKpi), /kpi/)
  const wrongTimes = { ...validSnapshot(), closedTimes: { "BBB-001": { entry: 1, exit: null } } }
  assert.throws(() => parseTradingSnapshot(wrongTimes), /closedTimes\.BBB-001\.entry/)
  const wrongRow = validSnapshot()
  wrongRow.closed = [["BBB", "SHORT", 8, 7.5, 0.5, 2.5, null, "2026-11-01", null, 1]]
  assert.throws(() => parseTradingSnapshot(wrongRow), /closed\[0\]/)
})

test("positionGroups parser accepts named summary/details and rejects missing fields", () => {
  const base = validSnapshot()
  const group = {
    groupKey: "AAA",
    summary: {
      Symbol: "AAA", Theme: null, TradeType: null, Direction: "LONG",
      NetQty: 2, EntryUSD: 10, MarkUSD: 11, InitialStopUSD: null,
      MovingStopUSD: null, TargetUSD: null, "CurrentR:R": 0, RemainRiskR: null,
      DownsideHKD: 0, UpsideHKD: 0, PositionValueHKD: 20, UnrealizedHKD: 2,
      "Unrealized%": 0.1, RealizedHKD: 0, EpisodePnLHKD: 2,
      EntryDate: "2026-11-01", DaysOpen: 0, Notes: null, DataCheck: "OK",
    },
    details: [{ date: "2026-11-01", buySell: "BUY", action: "OPEN", time: "09:30:00", qty: 2, price: 10, realizedHKD: 0, notes: null }],
  }
  const parsed = parseTradingSnapshot({ ...base, positionGroups: [group] })
  assert.equal(parsed.positionGroups?.[0]?.summary.Symbol, "AAA")
  assert.equal(parsed.positionGroups?.[0]?.details[0]?.action, "OPEN")
  const missing = { ...group, summary: { ...group.summary } as Record<string, unknown> }
  delete missing.summary.Theme
  assert.throws(() => parseTradingSnapshot({ ...base, positionGroups: [missing] }), /positionGroups\[0\]\.summary 缺少 Theme/)
  const badDetail = { ...group, details: [{ ...group.details[0], qty: "2" }] }
  assert.throws(() => parseTradingSnapshot({ ...base, positionGroups: [badDetail] }), /details\[0\]\.qty/)
})

test("period parser rejects bad strings, wrong widths and missing headers", () => {
  const withPeriod = (period: unknown) => ({ ...validSnapshot(), period })
  assert.throws(
    () => parseTradingSnapshot(withPeriod([["指标", "全部"], ["交易数", "bad"]])),
    /period\[1\]\[1\]/,
  )
  assert.throws(
    () => parseTradingSnapshot(withPeriod([["指标", "全部"], ["交易数", 1, 2]])),
    /period\[1\] 列数与表头不一致/,
  )
  assert.throws(
    () => parseTradingSnapshot(withPeriod([["指标", "全部"], []])),
    /period\[1\] 列数与表头不一致/,
  )
  assert.throws(
    () => parseTradingSnapshot(withPeriod([["错误", "全部"], ["交易数", 1]])),
    /必需表头 指标/,
  )
  assert.throws(() => parseTradingSnapshot(withPeriod([[]])), /period 缺少表头/)
  assert.deepEqual(
    parseTradingSnapshot(withPeriod([["指标", "全部"], ["交易数", null]])).period,
    [["指标", "全部"], ["交易数", null]],
  )
  assert.deepEqual(parseTradingSnapshot(withPeriod([])).period, [])
})

test("fictional demo snapshot parses and empty-account latest null is supported", () => {
  const demo = JSON.parse(
    readFileSync(new URL("../public/trading/snapshot.json", import.meta.url), "utf8"),
  )
  const parsed = parseTradingSnapshot(demo)
  assert.equal(parsed.closed.length, 2)
  assert.ok(demo.closed.every((row: [string, string, number, number, number, number, string, string, number, number, string]) =>
    Math.abs(row[4] - row[5] / demo.closedInitialRisk[row[10]]) < 1e-9,
  ))
  assert.equal(parsed.positions.length, 1)
  assert.equal(parsed.positionGroups?.[0]?.summary.Symbol, "DEMOA")
  assert.equal(parsed.positions[0][5], 156.8)
  assert.equal(parsed.positions[0][7], 2)
  const summary = parsed.positionGroups![0].summary
  const totalRealized = parsed.closed.reduce((sum, row) => sum + (row[5] ?? 0), 0)
  assert.deepEqual(parsed.kpi.slice(0, 3), [10000, 1, summary.UnrealizedHKD])
  assert.ok(Math.abs((parsed.kpi[3] ?? 0) - totalRealized) < 1e-9)
  assert.equal(parsed.dashboardMetrics.risk, Math.max(summary.MarkUSD! - summary.InitialStopUSD!, 0) * summary.NetQty! * 7.84)
  assert.equal(parsed.dashboardMetrics.stopNav, parsed.dashboardMetrics.latest! - parsed.dashboardMetrics.risk!)
  assert.equal(summary.PositionValueHKD, Math.abs(summary.NetQty!) * summary.MarkUSD! * 7.84)
  assert.equal(summary.DownsideHKD, Math.max(summary.MarkUSD! - summary.InitialStopUSD!, 0) * summary.NetQty! * 7.84)
  assert.equal(summary.UpsideHKD, Math.max(summary.TargetUSD! - summary.MarkUSD!, 0) * summary.NetQty! * 7.84)
  assert.equal(summary["CurrentR:R"], summary.UpsideHKD! / summary.DownsideHKD!)
  const oneR = parsed.dashboardMetrics.stopNav! * 0.01
  assert.ok(Math.abs(summary.RemainRiskR! - ((summary.EntryUSD! - summary.InitialStopUSD!) * summary.NetQty! * 7.84 / oneR)) < 1e-9)
  assert.deepEqual(parsed.dashboardMetrics.winRateWindows.map((window) => window.key), ["ytd", "threeMonths", "oneMonth"])
  assert.ok(parsed.dashboardMetrics.winRateWindows.every((window) => window.endDate === parsed.exportedAt.slice(0, 10)))
  assert.deepEqual(parsed.dashboardMetrics.winRateWindows[0].series.map((point) => point.value), [100, 50])
  assert.deepEqual(parsed.dashboardMetrics.winRateWindows[2].series.map((point) => point.value), [0])
  assert.equal(parsed.dashboardMetrics.winRateWindows[0].series[0].key, "2026-10-10#1")
  assert.deepEqual(parsed.period.slice(1).map((row) => row[0]), [
    "已平仓笔数", "胜率", "平均盈利 HKD", "平均亏损 HKD", "平均收益率", "平均持仓天数", "Profit Factor", "平均 R Multiple",
  ])
  assert.deepEqual(parsed.period[1], ["已平仓笔数", 2, 2, 1])

  const metrics = validSnapshot().dashboardMetrics
  const empty = parseTradingSnapshot({
    schemaVersion: 1,
    exportedAt: "2026-11-15 10:00:00",
    kpi: [0, 0, 0, 0],
    positions: [],
    closed: [],
    closedTimes: {},
    period: [["指标", "全部", "近60天", "近30天"], ["已平仓笔数", 0, 0, 0]],
    dashboardMetrics: {
      ...metrics,
      latest: null,
      risk: 0,
      missing: [],
      wins: 0,
      losses: 0,
      flat: 0,
      winRateWindows: metrics.winRateWindows.map((window) => ({
        ...window,
        wins: 0,
        losses: 0,
        flat: 0,
        points: [],
        series: [],
      })),
    },
  })
  assert.equal(empty.dashboardMetrics.latest, null)
  assert.equal(empty.dashboardMetrics.risk, 0)
  assert.deepEqual(empty.closed, [])
})

test("schema v2 state parses the computed snake_case plan fields", () => {
  const raw = JSON.parse(readFileSync(new URL("./fixtures/trading-state-v2.json", import.meta.url), "utf8"))
  const state = parseTradingState(raw)
  const plan = state.plans?.find((item) => item.plan_id === "P-TEST")
  assert.ok(plan)
  assert.equal(plan.entry_usd, 100)
  assert.equal(plan.suggested_qty, 22.9)
  assert.ok(Math.abs((plan.max_loss ?? 0) - 893.1) < 1e-9)
  // The fictional response represents a plan after its risk ratio changed; these
  // must not be the stale values persisted before the change.
  assert.notEqual(plan.suggested_qty, 11.5)
  assert.notEqual(plan.max_loss, 448.5)
})
