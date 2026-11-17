import * as React from "react"
import { InfoIcon } from "lucide-react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { WinRateWindow } from "@/data/trading/snapshot"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { formatNumber, windowRate } from "@/lib/trading"

const chartConfig = {
  value: {
    label: "累计胜率",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

const ranges = [
  { value: "ytd", label: "年内" },
  { value: "threeMonths", label: "近三个月" },
  { value: "oneMonth", label: "近一个月" },
] as const

type RangeKey = (typeof ranges)[number]["value"]

export function ChartAreaInteractive({ windows }: { windows: WinRateWindow[] }) {
  const [range, setRange] = React.useState<RangeKey>("ytd")
  const reducedMotion = useReducedMotion()
  const gradientId = `fill-winrate-${React.useId().replaceAll(":", "")}`
  const current = windows.find((window) => window.key === range) ?? windows[0]
  const data = React.useMemo(() => current?.series ?? [], [current])
  const rate = current ? windowRate(current) : null
  const ticks = React.useMemo(() => {
    const firstPerDate = data.filter(
      (point, index) => index === 0 || data[index - 1]?.date !== point.date,
    )
    const step = Math.max(1, Math.ceil(firstPerDate.length / 7))
    const selected = firstPerDate.filter(
      (_point, index) => index % step === 0 || index === firstPerDate.length - 1,
    )
    const seen = new Set<string>()
    return selected
      .filter((point) => {
        if (seen.has(point.date)) return false
        seen.add(point.date)
        return true
      })
      .map((point) => point.key)
  }, [data])

  return (
    <Card className="@container/card min-w-0">
      <CardHeader>
        <CardTitle>累计胜率</CardTitle>
        <CardDescription className="flex items-center gap-2">
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {formatNumber(rate, "%")}
          </span>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  aria-label="胜率统计口径"
                >
                  <InfoIcon className="size-3.5" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                {current
                  ? `${current.startDate} 至 ${current.endDate}；${current.wins} 胜、${current.losses} 负、${current.flat} 保本；保本不计入分母。`
                  : "暂无可计算的胜率。"}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardDescription>
        <CardAction>
          <ToggleGroup
            type="single"
            value={range}
            onValueChange={(value) => {
              if (value) setRange(value as RangeKey)
            }}
            variant="outline"
            className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
            aria-label="曲线范围"
          >
            {ranges.map((item) => (
              <ToggleGroupItem key={item.value} value={item.value}>
                {item.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Select value={range} onValueChange={(value) => setRange(value as RangeKey)}>
            <SelectTrigger
              size="sm"
              className="@[767px]/card:hidden w-32"
              aria-label="选择曲线范围"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {ranges.map((item) => (
                <SelectItem key={item.value} value={item.value} className="rounded-lg">
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {data.length ? (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-[250px] w-full"
            aria-label={`${current?.label ?? ""}累计胜率曲线，横轴为平仓日期，纵轴为 0–100%`}
          >
            <AreaChart data={data} accessibilityLayer>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-value)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="key"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                ticks={ticks}
                tickFormatter={(value) => String(value).split("#")[0]}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(value) => `${value}%`}
                tickLine={false}
                axisLine={false}
                width={44}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    indicator="dot"
                    labelFormatter={(_value, payload) => {
                      const point = payload?.[0]?.payload as
                        | { date?: string; order?: number }
                        | undefined
                      return point ? `${point.date} · 记录 ${point.order}` : "平仓日期"
                    }}
                    formatter={(value) => [
                      `${Number(value).toFixed(2)}%`,
                      "累计胜率",
                    ]}
                  />
                }
              />
              <Area
                dataKey="value"
                type="monotoneX"
                connectNulls={false}
                stroke="var(--color-value)"
                fill={`url(#${gradientId})`}
                strokeWidth={2}
                isAnimationActive={!reducedMotion}
                animationDuration={600}
                animationEasing="ease-out"
                dot={
                  data.length === 1
                    ? { r: 4, fill: "var(--color-value)", stroke: "var(--color-value)" }
                    : false
                }
                activeDot={{ r: 4 }}
              />
            </AreaChart>
          </ChartContainer>
        ) : (
          <div
            className="flex h-[250px] items-center justify-center rounded-[calc(var(--radius)-2px)] border border-dashed text-sm text-muted-foreground"
            role="img"
            aria-label="暂无累计胜率历史曲线"
          >
            暂无可计算的胜率曲线
          </div>
        )}
      </CardContent>
    </Card>
  )
}
