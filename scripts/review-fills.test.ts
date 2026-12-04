import test from "node:test"
import assert from "node:assert/strict"

import { parseFill } from "../src/components/review-fill-parse.ts"

const VALID = '{"time":"2026-10-27 23:18:37 CST","stage":"部分平仓","action":"SELL","qty":"40 股","price":"80.245 USD"}'
const PARTIAL = '{"stage":"部分平仓"}'
const BAD_JSON = '{"time":"2026-10-27 23:18:37 CST",'

test("parseFill accepts a complete fill and trims nothing away", () => {
  assert.deepEqual(parseFill(VALID), {
    time: "2026-10-27 23:18:37 CST",
    stage: "部分平仓",
    action: "SELL",
    qty: "40 股",
    price: "80.245 USD",
  })
})

test("parseFill rejects broken or incomplete markers", () => {
  assert.equal(parseFill(null), null)
  assert.equal(parseFill(""), null)
  assert.equal(parseFill(BAD_JSON), null, "非法 JSON 保留原文")
  assert.equal(parseFill(PARTIAL), null, "缺少字段的标记保留原文")
  assert.equal(
    parseFill('{"time":"2026-10-27 23:18:37 CST","stage":"部分平仓","action":"SELL","qty":"40 股","price":""}'),
    null,
    "空价格不是完整成交行",
  )
})
