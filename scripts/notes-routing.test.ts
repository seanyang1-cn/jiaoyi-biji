import test from "node:test"
import assert from "node:assert/strict"

import {
  allNotes,
  SECTION_TABS,
  DEFAULT_SECTION_TAB,
  getMonthIdFromPath,
  getNoteByPath,
  isNotesPath,
  latestMonthNotePath,
  latestSectionNote,
  normalizePathname,
  notesInSection,
  searchNotes,
  sectionNotes,
  sectionTabByPath,
  sectionTabById,
  type NoteSection,
} from "../src/data/notes.ts"

test("section tabs are fixed, unique and map to /notes routes", () => {
  assert.equal(DEFAULT_SECTION_TAB.id, "case-study")
  assert.deepEqual(
    SECTION_TABS.map((tab) => tab.path),
    ["/notes/case-study", "/notes/process", "/notes/mindset"],
  )
  assert.equal(new Set(SECTION_TABS.map((tab) => tab.id)).size, SECTION_TABS.length)
  for (const tab of SECTION_TABS) {
    assert.equal(sectionTabById(tab.id)?.path, tab.path)
    assert.equal(sectionTabByPath(tab.path)?.id, tab.id)
  }
  assert.equal(sectionTabByPath("/notes/2026-11"), null)
})

test("section lists cover every note once, newest first, same day keeps source order", () => {
  const sections: NoteSection[] = ["Case Study", "思考过程", "心态"]
  const seen = new Set<string>()
  let total = 0
  for (const section of sections) {
    const notes = sectionNotes(section)
    assert.equal(notes.length, notesInSection(section))
    assert.ok(notes.every((note) => note.section === section))
    for (const note of notes) {
      assert.equal(seen.has(note.path), false, `重复：${note.path}`)
      seen.add(note.path)
      total += 1
    }
    for (let index = 1; index < notes.length; index += 1) {
      const previous = notes[index - 1]
      const current = notes[index]
      assert.ok(
        previous.date >= current.date,
        `${previous.path}(${previous.date}) 应不早于 ${current.path}(${current.date})`,
      )
    }
  }
  // 精选文章在所属栏目只出现一次：全站每篇文章都在且仅在一个栏目列表里。
  assert.equal(total, allNotes.length)
  const latest = latestSectionNote("Case Study")
  assert.ok(latest)
  assert.equal(latest, sectionNotes("Case Study")[0])
})

test("legacy month paths resolve to that month's newest article", () => {
  assert.equal(getMonthIdFromPath("/notes/2026-11"), "2026-11")
  assert.equal(getMonthIdFromPath("/2026-10"), "2026-10")
  assert.equal(getMonthIdFromPath("/notes/case-study"), null)
  for (const path of ["/notes/2026-11", "/2026-10", "/notes/2026-02"]) {
    const target = latestMonthNotePath(path)
    assert.ok(target, path)
    assert.ok(getNoteByPath(target), target)
  }
  assert.equal(latestMonthNotePath("/notes/1999-01"), null)
})

test("notes area covers /notes, section routes and article URLs", () => {
  assert.equal(isNotesPath("/notes"), true)
  for (const tab of SECTION_TABS) assert.equal(isNotesPath(tab.path), true)
  const note = allNotes[0]
  assert.equal(isNotesPath(note.path), true)
  assert.equal(isNotesPath("/trading"), false)
  assert.equal(isNotesPath("/trading/reviews"), false)
})

test("search covers all notes across months", () => {
  assert.equal(searchNotes("").length, allNotes.length)
  const sample = allNotes[0]
  const token = sample.title.slice(0, 2)
  assert.ok(searchNotes(token).some((note) => note.path === sample.path))
})

test("trailing slashes normalize cleanly across top-level and detail routes", () => {
  assert.equal(normalizePathname("/"), "/")
  assert.equal(normalizePathname("/trading/"), "/trading")
  assert.equal(normalizePathname("/trading/reviews/"), "/trading/reviews")
  assert.equal(normalizePathname("/trading/reviews/GLDM-004/"), "/trading/reviews/GLDM-004")
  assert.equal(isNotesPath("/notes/"), true)
  assert.equal(sectionTabByPath("/notes/case-study/")?.id, "case-study")
  assert.equal(getNoteByPath(`${allNotes[0].path}/`)?.path, allNotes[0].path)
})
