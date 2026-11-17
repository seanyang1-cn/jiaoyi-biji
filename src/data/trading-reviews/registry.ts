import { reviewPath } from "@/lib/trading"

export type TradingReviewMeta = {
  episodeKey: string
  symbol: string
  title: string
  exitDate: string
  finalized: boolean
  hasBody: boolean
}

const registry: TradingReviewMeta[] = [
  {
    episodeKey: "GLDM-004",
    symbol: "GLDM",
    title: "GLDM",
    exitDate: "2026-10-28",
    finalized: true,
    hasBody: true,
  },
  {
    episodeKey: "EWY-001",
    symbol: "EWY",
    title: "EWY",
    exitDate: "2026-10-22",
    finalized: true,
    hasBody: true,
  },
]

export const tradingReviewMetas = registry

export function getReviewMeta(episodeKey: string) {
  return registry.find((review) => review.episodeKey === episodeKey)
}

export function isPublishedReviewMeta(review: TradingReviewMeta) {
  return review.finalized && review.hasBody
}

export function finalizedReviewMetas() {
  return registry
    .filter(isPublishedReviewMeta)
    .sort(
      (left, right) =>
        right.exitDate.localeCompare(left.exitDate) ||
        left.episodeKey.localeCompare(right.episodeKey),
    )
}

export function reviewHref(episodeKey: string) {
  const review = getReviewMeta(episodeKey)
  return review && isPublishedReviewMeta(review) ? reviewPath(episodeKey) : null
}
