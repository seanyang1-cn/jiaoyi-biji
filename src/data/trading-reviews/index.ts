import {
  finalizedReviewMetas,
  getReviewMeta,
  tradingReviewMetas,
  type TradingReviewMeta,
} from "./registry"

import ewy001Body from "./EWY-001.html?raw"
import gldm004Body from "./GLDM-004.html?raw"

export type TradingReview = TradingReviewMeta & {
  body: string
}

const bodies: Record<string, string> = {
  "GLDM-004": gldm004Body,
  "EWY-001": ewy001Body,
}

const registry: TradingReview[] = tradingReviewMetas.map((review) => ({
  ...review,
  body: bodies[review.episodeKey] ?? "",
}))

export const tradingReviews = registry

export function getTradingReview(episodeKey: string) {
  const meta = getReviewMeta(episodeKey)
  return meta ? registry.find((review) => review.episodeKey === meta.episodeKey) : undefined
}

export function isPublishedReview(review: TradingReview) {
  return review.finalized && review.body.trim().length > 0
}

export function finalizedReviews() {
  return finalizedReviewMetas()
    .map((meta) => registry.find((review) => review.episodeKey === meta.episodeKey))
    .filter((review): review is TradingReview => Boolean(review))
}

export { getReviewMeta, finalizedReviewMetas, reviewHref } from "./registry"
export type { TradingReviewMeta } from "./registry"
