export type Numeric = number | null

export type ClosedRow = [
  string,
  string,
  Numeric,
  Numeric,
  Numeric,
  Numeric,
  string | null,
  string,
  Numeric,
  number,
  string,
]

export type PositionRow = [
  string,
  string,
  Numeric,
  Numeric,
  Numeric,
  Numeric,
  string | null,
  Numeric,
]

export type WindowSeriesPoint = {
  key: string
  date: string
  order: number
  value: Numeric
}

export type WinRateWindow = {
  key: string
  label: string
  startDate: string
  endDate: string
  wins: number
  losses: number
  flat: number
  points: Numeric[]
  series: WindowSeriesPoint[]
}

export type DashboardMetrics = {
  stopNavLabel: string
  stopNav: Numeric | string
  latest: Numeric
  risk: Numeric
  missing: string[]
  crossed: string[]
  wins: number
  losses: number
  flat: number
  winRateWindows: WinRateWindow[]
}


export const POSITION_SUMMARY_FIELDS = [
  "Symbol",
  "Theme",
  "TradeType",
  "Direction",
  "NetQty",
  "EntryUSD",
  "MarkUSD",
  "InitialStopUSD",
  "MovingStopUSD",
  "TargetUSD",
  "CurrentR:R",
  "RemainRiskR",
  "DownsideHKD",
  "UpsideHKD",
  "PositionValueHKD",
  "UnrealizedHKD",
  "Unrealized%",
  "RealizedHKD",
  "EpisodePnLHKD",
  "EntryDate",
  "DaysOpen",
  "Notes",
  "DataCheck",
] as const

export type PositionSummary = {
  Symbol: string
  Theme: string | null
  TradeType: string | null
  Direction: string
  NetQty: Numeric
  EntryUSD: Numeric
  MarkUSD: Numeric
  InitialStopUSD: Numeric
  MovingStopUSD: Numeric
  TargetUSD: Numeric
  "CurrentR:R": Numeric
  RemainRiskR: Numeric
  DownsideHKD: Numeric
  UpsideHKD: Numeric
  PositionValueHKD: Numeric
  UnrealizedHKD: Numeric
  "Unrealized%": Numeric
  RealizedHKD: Numeric
  EpisodePnLHKD: Numeric
  EntryDate: string | null
  DaysOpen: Numeric
  Notes: string | null
  DataCheck: string | null
}

export type PositionDetail = {
  date: string | null
  buySell: string
  action: string
  time: string | null
  qty: Numeric
  price: Numeric
  realizedHKD: Numeric
  notes: string | null
}

export type PositionGroup = {
  groupKey: string
  summary: PositionSummary
  details: PositionDetail[]
}

export type TradingSnapshot = {
  schemaVersion: 1 | 2
  exportedAt: string
  remainTotalR?: number | null
  kpi: Numeric[]
  positions: PositionRow[]
  positionGroups?: PositionGroup[]
  closed: ClosedRow[]
  closedTimes: Record<string, { entry: string | null; exit: string | null }>
  period: (string | Numeric)[][]
  dashboardMetrics: DashboardMetrics
}

export type TradingPlanHistoryItem = {
  at: string
  change: unknown
  by: string
}

export type TradingPlan = {
  plan_id: string
  symbol: string
  theme: string | null
  tradetype: string | null
  direction: string
  entry_usd: Numeric
  initial_stop: Numeric
  target_usd: Numeric
  rr: Numeric
  risk_units: Numeric
  risk_per_share: Numeric
  suggested_qty: Numeric
  position_value: Numeric
  max_loss: Numeric
  max_gain: Numeric
  status: string
  episode_key: string | null
  notes: string | null
  created_at: string
  updated_at: string
  fx_rate: Numeric
  history?: TradingPlanHistoryItem[]
}

export type TradingSettingsRow = {
  symbol: string
  initial_stop: Numeric
  moving_stop: Numeric
  target_usd: Numeric
  tradetype: string | null
  theme: string | null
  notes: string | null
}

export type TradingEditorField = {
  value: Numeric | string | null
  source?: string
  sourceLabel?: string
  planId?: string | null
}

export type TradingEditorEntry = {
  symbol: string
  groupKey: string
  episodeKey?: string
  initialStop: TradingEditorField
  movingStop: TradingEditorField
  target: TradingEditorField
  theme: TradingEditorField
  tradetype: TradingEditorField
  notes: TradingEditorField
}

export type TradingState = TradingSnapshot & {
  schemaVersion: 1 | 2
  revision?: number
  editors?: TradingEditorEntry[]
  plans?: TradingPlan[]
  settings?: Record<string, TradingSettingsRow>
  closedInitialRisk?: Record<string, Numeric>
  riskRatio?: number | null
  oneR?: Numeric
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "SnapshotError"
  }
}

function invalid(message: string): never {
  throw new SnapshotError(message)
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function isNumeric(value: unknown): value is Numeric {
  return value === null || (typeof value === "number" && Number.isFinite(value))
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") invalid(`${label} 缺失或不是字符串`)
  return value
}

function requireNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) invalid(`${label} 缺失或不是数字`)
  return value
}

function requireArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) invalid(`${label} 缺失或不是数组`)
  return value
}

function requireStringArray(value: unknown, label: string): string[] {
  const array = requireArray(value, label)
  if (array.some((item) => typeof item !== "string")) invalid(`${label} 含非字符串值`)
  return array as string[]
}

function parseWinRateWindow(value: unknown, index: number): WinRateWindow {
  const label = `dashboardMetrics.winRateWindows[${index}]`
  if (!isObject(value)) invalid(`${label} 不是对象`)
  const points = requireArray(value.points, `${label}.points`)
  if (points.some((point) => !isNumeric(point))) invalid(`${label}.points 含非法值`)
  const series = requireArray(value.series, `${label}.series`).map((point, pointIndex) => {
    if (!isObject(point)) invalid(`${label}.series[${pointIndex}] 不是对象`)
    return {
      key: requireString(point.key, `${label}.series[${pointIndex}].key`),
      date: requireString(point.date, `${label}.series[${pointIndex}].date`),
      order: requireNumber(point.order, `${label}.series[${pointIndex}].order`),
      value: isNumeric(point.value) ? point.value : invalid(`${label}.series[${pointIndex}].value 含非法值`),
    }
  })
  return {
    key: requireString(value.key, `${label}.key`),
    label: requireString(value.label, `${label}.label`),
    startDate: requireString(value.startDate, `${label}.startDate`),
    endDate: requireString(value.endDate, `${label}.endDate`),
    wins: requireNumber(value.wins, `${label}.wins`),
    losses: requireNumber(value.losses, `${label}.losses`),
    flat: requireNumber(value.flat, `${label}.flat`),
    points: points as Numeric[],
    series,
  }
}

function parseMetrics(value: unknown): DashboardMetrics {
  if (!isObject(value)) invalid("dashboardMetrics 缺失或不是对象")
  const stopNav = value.stopNav
  if (typeof stopNav !== "string" && !isNumeric(stopNav)) invalid("dashboardMetrics.stopNav 类型错误")
  return {
    stopNavLabel: requireString(value.stopNavLabel, "dashboardMetrics.stopNavLabel"),
    stopNav,
    latest: isNumeric(value.latest) ? value.latest : invalid("dashboardMetrics.latest 类型错误"),
    risk: isNumeric(value.risk) ? value.risk : invalid("dashboardMetrics.risk 类型错误"),
    missing: requireStringArray(value.missing, "dashboardMetrics.missing"),
    crossed: requireStringArray(value.crossed, "dashboardMetrics.crossed"),
    wins: requireNumber(value.wins, "dashboardMetrics.wins"),
    losses: requireNumber(value.losses, "dashboardMetrics.losses"),
    flat: requireNumber(value.flat, "dashboardMetrics.flat"),
    winRateWindows: requireArray(value.winRateWindows, "dashboardMetrics.winRateWindows").map(parseWinRateWindow),
  }
}

function parsePosition(row: unknown, index: number): PositionRow {
  const label = `positions[${index}]`
  const cells = requireArray(row, label)
  if (cells.length !== 8) invalid(`${label} 应有 8 列`)
  if (typeof cells[0] !== "string" || typeof cells[1] !== "string") invalid(`${label} 标的或方向类型错误`)
  if (cells[6] !== null && typeof cells[6] !== "string") invalid(`${label} 进场日期类型错误`)
  for (const column of [2, 3, 4, 5, 7]) {
    if (!isNumeric(cells[column])) invalid(`${label} 第 ${column} 列类型错误`)
  }
  return cells as PositionRow
}

function parseClosed(row: unknown, index: number): ClosedRow {
  const label = `closed[${index}]`
  const cells = requireArray(row, label)
  if (cells.length !== 11) invalid(`${label} 应有 11 列`)
  for (const column of [0, 1, 7, 10]) {
    if (typeof cells[column] !== "string") invalid(`${label} 第 ${column} 列类型错误`)
  }
  if (cells[6] !== null && typeof cells[6] !== "string") invalid(`${label} 第 6 列类型错误`)
  for (const column of [2, 3, 4, 5, 8]) {
    if (!isNumeric(cells[column])) invalid(`${label} 第 ${column} 列类型错误`)
  }
  if (typeof cells[9] !== "number" || !Number.isFinite(cells[9])) invalid(`${label} Seq 类型错误`)
  return cells as ClosedRow
}


const POSITION_TEXT_FIELDS = new Set(["Symbol", "Theme", "TradeType", "Direction", "EntryDate", "Notes", "DataCheck"])
const DETAIL_TEXT_FIELDS = new Set(["date", "buySell", "action", "time", "notes"])

function parsePositionGroups(value: unknown): PositionGroup[] {
  return requireArray(value, "positionGroups").map((group, index) => {
    const label = `positionGroups[${index}]`
    if (!isObject(group)) invalid(`${label} 不是对象`)
    if (typeof group.groupKey !== "string" || !group.groupKey) invalid(`${label}.groupKey 类型错误`)
    if (!isObject(group.summary)) invalid(`${label}.summary 不是对象`)
    const summary: Record<string, string | Numeric> = {}
    for (const field of POSITION_SUMMARY_FIELDS) {
      if (!(field in group.summary)) invalid(`${label}.summary 缺少 ${field}`)
      const cell = group.summary[field]
      if (POSITION_TEXT_FIELDS.has(field)) {
        if (cell !== null && typeof cell !== "string") invalid(`${label}.summary.${field} 类型错误`)
      } else if (!isNumeric(cell)) invalid(`${label}.summary.${field} 类型错误`)
      summary[field] = cell as string | Numeric
    }
    const details = requireArray(group.details, `${label}.details`).map((detail, detailIndex) => {
      const detailLabel = `${label}.details[${detailIndex}]`
      if (!isObject(detail)) invalid(`${detailLabel} 不是对象`)
      const parsedDetail: Record<string, string | Numeric> = {}
      for (const field of ["date", "buySell", "action", "time", "qty", "price", "realizedHKD", "notes"]) {
        if (!(field in detail)) invalid(`${detailLabel} 缺少 ${field}`)
        const cell = detail[field]
        if (DETAIL_TEXT_FIELDS.has(field)) {
          if (cell !== null && typeof cell !== "string") invalid(`${detailLabel}.${field} 类型错误`)
        } else if (!isNumeric(cell)) invalid(`${detailLabel}.${field} 类型错误`)
        parsedDetail[field] = cell as string | Numeric
      }
      return parsedDetail as PositionDetail
    })
    return { groupKey: group.groupKey, summary: summary as PositionSummary, details }
  })
}

function parsePeriod(value: unknown): (string | Numeric)[][] {
  const rows = requireArray(value, "period")
  if (!rows.length) return []
  const headers = requireArray(rows[0], "period[0]")
  if (headers.length < 2) invalid("period 缺少表头")
  if (headers.some((header) => typeof header !== "string" || !header.trim())) invalid("period[0] 表头含非法文本")
  if (headers[0] !== "指标") invalid("period 缺少必需表头 指标")
  const parsed: (string | Numeric)[][] = [headers as string[]]
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
    const row = requireArray(rows[rowIndex], `period[${rowIndex}]`)
    if (row.length !== headers.length) invalid(`period[${rowIndex}] 列数与表头不一致`)
    if (typeof row[0] !== "string") invalid(`period[${rowIndex}][0] 不是文本`)
    for (let columnIndex = 1; columnIndex < row.length; columnIndex++) {
      if (!isNumeric(row[columnIndex])) invalid(`period[${rowIndex}][${columnIndex}] 不是有限数字或 null`)
    }
    parsed.push(row as (string | Numeric)[])
  }
  return parsed
}

export function parseTradingSnapshot(value: unknown): TradingSnapshot {
  if (!isObject(value)) invalid("快照不是对象")
  const version = value.schemaVersion
  if (version !== 1 && version !== 2) invalid(`不支持的快照版本：${String(version)}`)
  const kpi = requireArray(value.kpi, "kpi")
  if (kpi.length !== 4 || kpi.some((item) => !isNumeric(item))) invalid("kpi 必须是 4 个数字或 null")
  const positions = requireArray(value.positions, "positions").map(parsePosition)
  const closed = requireArray(value.closed, "closed").map(parseClosed)
  if (!isObject(value.closedTimes)) invalid("closedTimes 缺失或不是对象")
  const closedTimes: TradingSnapshot["closedTimes"] = {}
  for (const [key, times] of Object.entries(value.closedTimes)) {
    if (!isObject(times)) invalid(`closedTimes.${key} 不是对象`)
    for (const field of ["entry", "exit"] as const) {
      const time = times[field]
      if (time !== null && time !== undefined && typeof time !== "string") invalid(`closedTimes.${key}.${field} 类型错误`)
    }
    closedTimes[key] = {
      entry: typeof times.entry === "string" ? times.entry : null,
      exit: typeof times.exit === "string" ? times.exit : null,
    }
  }
  const period = parsePeriod(value.period)
  const positionGroups = value.positionGroups === undefined ? undefined : parsePositionGroups(value.positionGroups)
  const remainTotalR = value.remainTotalR
  if (remainTotalR !== undefined && !isNumeric(remainTotalR)) invalid("remainTotalR 必须是数字或 null")
  return {
    schemaVersion: version,
    exportedAt: requireString(value.exportedAt, "exportedAt"),
    ...(remainTotalR === undefined ? {} : { remainTotalR: remainTotalR as Numeric }),
    kpi: kpi as Numeric[],
    positions,
    ...(positionGroups === undefined ? {} : { positionGroups }),
    closed,
    closedTimes,
    period,
    dashboardMetrics: parseMetrics(value.dashboardMetrics),
  }
}

function requireNullableNumber(value: unknown, label: string): Numeric {
  if (value === null || value === undefined) return null
  return requireNumber(value, label)
}

function requireNullableString(value: unknown, label: string): string | null {
  if (value === null || value === undefined) return null
  return requireString(value, label)
}

function parseEditorField(value: unknown, label: string): TradingEditorField {
  if (!isObject(value)) invalid(`${label} 不是对象`)
  const raw = value.value
  if (raw !== null && typeof raw !== "string" && !isNumeric(raw)) invalid(`${label}.value 类型错误`)
  const field: TradingEditorField = { value: raw as Numeric | string | null }
  if (value.source !== undefined) field.source = requireString(value.source, `${label}.source`)
  if (value.sourceLabel !== undefined) field.sourceLabel = requireString(value.sourceLabel, `${label}.sourceLabel`)
  if (value.planId !== undefined && value.planId !== null && typeof value.planId !== "string") {
    invalid(`${label}.planId 类型错误`)
  }
  field.planId = typeof value.planId === "string" ? value.planId : null
  return field
}

function parseEditorEntry(value: unknown, index: number): TradingEditorEntry {
  const label = `editors[${index}]`
  if (!isObject(value)) invalid(`${label} 不是对象`)
  const symbol = requireString(value.symbol, `${label}.symbol`)
  const groupKey = requireString(value.groupKey, `${label}.groupKey`)
  return {
    symbol,
    groupKey,
    initialStop: parseEditorField(value.initialStop, `${label}.initialStop`),
    movingStop: parseEditorField(value.movingStop, `${label}.movingStop`),
    target: parseEditorField(value.target, `${label}.target`),
    theme: parseEditorField(value.theme, `${label}.theme`),
    tradetype: parseEditorField(value.tradetype, `${label}.tradetype`),
    notes: parseEditorField(value.notes, `${label}.notes`),
  }
}

function parsePlan(value: unknown, index: number): TradingPlan {
  const label = `plans[${index}]`
  if (!isObject(value)) invalid(`${label} 不是对象`)
  const history = value.history === undefined
    ? undefined
    : requireArray(value.history, `${label}.history`).map((item, itemIndex) => {
        const itemLabel = `${label}.history[${itemIndex}]`
        if (!isObject(item)) invalid(`${itemLabel} 不是对象`)
        return {
          at: requireString(item.at, `${itemLabel}.at`),
          change: item.change ?? null,
          by: requireString(item.by, `${itemLabel}.by`),
        }
      })
  return {
    plan_id: requireString(value.plan_id, `${label}.plan_id`),
    symbol: requireString(value.symbol, `${label}.symbol`),
    theme: requireNullableString(value.theme, `${label}.theme`),
    tradetype: requireNullableString(value.tradetype, `${label}.tradetype`),
    direction: requireString(value.direction, `${label}.direction`),
    entry_usd: requireNullableNumber(value.entry_usd, `${label}.entry_usd`),
    initial_stop: requireNullableNumber(value.initial_stop, `${label}.initial_stop`),
    target_usd: requireNullableNumber(value.target_usd, `${label}.target_usd`),
    rr: requireNullableNumber(value.rr, `${label}.rr`),
    risk_units: requireNullableNumber(value.risk_units, `${label}.risk_units`),
    risk_per_share: requireNullableNumber(value.risk_per_share, `${label}.risk_per_share`),
    suggested_qty: requireNullableNumber(value.suggested_qty, `${label}.suggested_qty`),
    position_value: requireNullableNumber(value.position_value, `${label}.position_value`),
    max_loss: requireNullableNumber(value.max_loss, `${label}.max_loss`),
    max_gain: requireNullableNumber(value.max_gain, `${label}.max_gain`),
    status: requireString(value.status, `${label}.status`),
    episode_key: requireNullableString(value.episode_key, `${label}.episode_key`),
    notes: requireNullableString(value.notes, `${label}.notes`),
    created_at: requireString(value.created_at, `${label}.created_at`),
    updated_at: requireString(value.updated_at, `${label}.updated_at`),
    fx_rate: requireNullableNumber(value.fx_rate, `${label}.fx_rate`),
    ...(history === undefined ? {} : { history }),
  }
}

function parseSettingsRow(value: unknown, symbol: string): TradingSettingsRow {
  const label = `settings.${symbol}`
  if (!isObject(value)) invalid(`${label} 不是对象`)
  return {
    symbol: requireString(value.symbol ?? symbol, `${label}.symbol`),
    initial_stop: requireNullableNumber(value.initial_stop, `${label}.initial_stop`),
    moving_stop: requireNullableNumber(value.moving_stop, `${label}.moving_stop`),
    target_usd: requireNullableNumber(value.target_usd, `${label}.target_usd`),
    tradetype: requireNullableString(value.tradetype, `${label}.tradetype`),
    theme: requireNullableString(value.theme, `${label}.theme`),
    notes: requireNullableString(value.notes, `${label}.notes`),
  }
}

// schemaVersion 2 state: snapshot superset plus revision, editor metadata,
// plans, per-symbol settings and the risk ratio.
export function parseTradingState(value: unknown): TradingState {
  const snapshot = parseTradingSnapshot(value)
  if (snapshot.schemaVersion !== 2 || !isObject(value)) return snapshot
  const revision = value.revision
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0) {
    invalid("revision 必须是非负整数")
  }
  const editors = value.editors === undefined
    ? undefined
    : requireArray(value.editors, "editors").map(parseEditorEntry)
  const plans = value.plans === undefined
    ? undefined
    : requireArray(value.plans, "plans").map(parsePlan)
  let settings: Record<string, TradingSettingsRow> | undefined
  if (value.settings !== undefined) {
    if (!isObject(value.settings)) invalid("settings 不是对象")
    settings = {}
    for (const [symbol, row] of Object.entries(value.settings)) settings[symbol] = parseSettingsRow(row, symbol)
  }
  let closedInitialRisk: Record<string, Numeric> | undefined
  if (value.closedInitialRisk !== undefined) {
    if (!isObject(value.closedInitialRisk)) invalid("closedInitialRisk 不是对象")
    closedInitialRisk = {}
    for (const [key, amount] of Object.entries(value.closedInitialRisk)) {
      closedInitialRisk[key] = requireNullableNumber(amount, `closedInitialRisk.${key}`)
    }
  }
  const riskRatio = value.riskRatio === undefined || value.riskRatio === null
    ? null
    : requireNumber(value.riskRatio, "riskRatio")
  const oneR = value.oneR === undefined ? undefined : requireNullableNumber(value.oneR, "oneR")
  return {
    ...snapshot,
    revision,
    ...(editors === undefined ? {} : { editors }),
    ...(plans === undefined ? {} : { plans }),
    ...(settings === undefined ? {} : { settings }),
    ...(closedInitialRisk === undefined ? {} : { closedInitialRisk }),
    riskRatio,
    ...(oneR === undefined ? {} : { oneR }),
  }
}
