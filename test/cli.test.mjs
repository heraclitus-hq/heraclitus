import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changelogSection, cleanNotes, split, workflow } from '../bin/heraclitus.mjs'

const CHANGELOG = `# Changelog

## [Unreleased]

## [2.4.0] - 2026-12-01
### Added
- Offline mode: the app works without a connection.

## [2.3.1] - 2026-11-20
- Fixed a crash on start.
`

test('changelog: newest non-empty section, skipping an empty Unreleased', () => {
  const s = changelogSection(CHANGELOG)
  assert.equal(s?.version, '2.4.0')
  assert.match(s?.body || '', /Offline mode/)
})

test('changelog: a named version, with or without v', () => {
  assert.match(changelogSection(CHANGELOG, 'v2.3.1')?.body || '', /crash/)
  assert.equal(changelogSection(CHANGELOG, '2.3')?.body, undefined)
})

test('release notes lose GitHub boilerplate', () => {
  const body = "## What's Changed\n* Add offline mode by @ana in https://github.com/a/b/pull/12\n\n## New Contributors\n* @ana made their first contribution\n\n**Full Changelog**: https://github.com/a/b/compare/v1...v2"
  assert.equal(cleanNotes(body), "## What's Changed\n* Add offline mode")
})

test('long notes split into summary and details', () => {
  const long = Array.from({ length: 200 }, (_, i) => `- change number ${i} with some words`).join('\n')
  const { summary, details } = split(long)
  assert.ok(summary.length <= 3900 && summary.length > 2000)
  assert.equal(details, long)
})

test('workflow is the six-line release workflow', () => {
  assert.match(workflow(), /uses: heraclitus-hq\/heraclitus@v1/)
  assert.match(workflow('Rocket'), /product: "Rocket"/)
})
