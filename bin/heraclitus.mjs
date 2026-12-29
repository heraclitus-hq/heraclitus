#!/usr/bin/env node
// @ts-check
/**
 * heraclitus: send what you shipped to Heraclitus (https://heraclitus.io), which writes the posts for your
 * networks in your voice and waits for your approval. It sends only the text you give it (release notes, a
 * CHANGELOG section, commit subjects) with an API key. Heraclitus never gets access to your repository.
 *
 *   npx @heraclitus-hq/cli announce --title "Offline mode" --summary "The app now works without a connection."
 *   npx @heraclitus-hq/cli announce --from-release v2.4.0
 *   npx @heraclitus-hq/cli init
 *
 * The same file is the GitHub Action heraclitus-hq/heraclitus: run with no command and INPUT_API-KEY set (as the
 * Actions runner does), it reads the release from the workflow's event. No dependencies; Node 18+.
 */
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const VERSION = '1.1.3'
const DEFAULT_API = 'https://app.heraclitus.io'
const DOCS = 'https://docs.heraclitus.io/setup/github-action'
const IN_ACTION = !process.argv[2] && 'INPUT_API-KEY' in process.env

const HELP = `heraclitus ${VERSION}: social media for developers

Send what you shipped to Heraclitus. It writes one post per network in your
voice, and they wait for your approval. Only the text you send leaves your
machine; Heraclitus needs no access to your repository.

Usage
  heraclitus announce [options]     Send a release or a change
  heraclitus init [options]         Add the GitHub Action workflow to this repo

Where the text comes from (pick one, or give --title and --summary)
  --from-release <tag|latest>       A GitHub release: its name, notes, tag and link
  --from-changelog [file]           A section of CHANGELOG.md (--version, else the newest)
  --from-git                        Commit subjects since the last tag

Announce options
  --title <text>                    A short name for what shipped
  --summary <text>                  What users can now do, in a sentence or three
  --details <text>                  More context (why it matters, limits)
  --version <tag>                   The version, e.g. v2.4.0 (re-sending one is ignored)
  --url <https://…>                 A public link: release notes, docs
  --image <https://…>               A public screenshot to attach (repeatable)
  --product <name|id>               Which product, when you have several
  --repo <owner/name>               Matches the product (default: git remote origin)
  --dry-run                         Print what would be sent, send nothing
  --json                            Print Heraclitus's answer as JSON

Init options
  --product <name>                  Written into the workflow
  --force                           Overwrite an existing workflow file

Environment
  HERACLITUS_API_KEY                Your key (Settings → Developers in Heraclitus)
  HERACLITUS_API_URL                Default ${DEFAULT_API}
  GITHUB_TOKEN                      Optional, for --from-release on private repos

Docs: ${DOCS}`

class UsageError extends Error {}

// --- Arguments ---

/** @typedef {{ _: string[], [key: string]: string | boolean | string[] }} Args */

/** @param {string[]} argv @returns {Args} */
const parseArgs = argv => {
  /** @type {Args} */
  const out = { _: [] }
  const flags = new Set(['dry-run', 'json', 'force', 'from-git', 'help', 'version', 'github-event'])
  const optional = new Set(['from-changelog'])
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a.startsWith('--')) { out._.push(a); continue }
    const [name, inline] = a.slice(2).split(/=(.*)/s, 2)
    if (flags.has(name)) { out[name] = true; continue }
    let value = inline
    if (value === undefined) {
      const next = argv[i + 1]
      if (optional.has(name) && (next === undefined || next.startsWith('--'))) { out[name] = true; continue }
      if (next === undefined) throw new UsageError(`--${name} needs a value.`)
      value = next
      i++
    }
    if (name === 'image') out.image = [...(/** @type {string[]} */ (out.image) || []), value]
    else out[name] = value
  }
  return out
}

/** @param {Args} args @param {string} name */
const str = (args, name) => typeof args[name] === 'string' ? /** @type {string} */ (args[name]).trim() : ''

// --- Sources ---

/** @param {string} cmd @param {string[]} argv */
const run = (cmd, argv) => {
  try { return execFileSync(cmd, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' }
}

/** owner/name from a remote URL or owner/name. */
const repoName = (/** @type {string} */ raw) => {
  const m = String(raw || '').trim().replace(/\.git$/, '').match(/(?:github\.com[/:]|gitlab\.com[/:])?([\w.-]+\/[\w.-]+)$/i)
  return m ? m[1] : ''
}

const gitRepo = () => process.env.GITHUB_REPOSITORY || repoName(run('git', ['remote', 'get-url', 'origin']))

/**
 * Release notes made for people, not robots: drops GitHub's "Full Changelog" line, "New Contributors" and the
 * "by @someone in https://…/pull/12" tails of generated notes, and HTML comments.
 * @param {string} body
 */
export const cleanNotes = body => String(body || '')
  .replace(/\r\n/g, '\n')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/^#+\s*New Contributors[\s\S]*?(?=^#+\s|(?![\s\S]))/im, '')
  .replace(/^\*\*Full Changelog\*\*:.*$/gim, '')
  .replace(/ by @[\w-]+(?:\[bot\])? in https:\/\/\S+/g, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim()

/** A summary under the API's 4,000 characters, cut at a paragraph or line; the rest goes in details. @param {string} notes */
export const split = notes => {
  if (notes.length <= 3900) return { summary: notes, details: '' }
  const cut = Math.max(notes.lastIndexOf('\n\n', 3900), notes.lastIndexOf('\n', 3900), 2000)
  return { summary: notes.slice(0, cut).trim(), details: notes }
}

/** @param {{ name?: string | null, body?: string | null, tag_name?: string, html_url?: string }} release */
const fromReleaseObject = release => {
  const notes = cleanNotes(release.body || '')
  const tag = release.tag_name || ''
  const title = (release.name || '').trim() || tag
  return { title, ...split(notes || title), version: tag || undefined, url: release.html_url || undefined }
}

/** @param {string} tag @param {string} repo */
const fromRelease = async (tag, repo) => {
  if (!repo) throw new UsageError('Which repo? Pass --repo owner/name (no git remote "origin" here).')
  const path = tag === 'latest' ? 'releases/latest' : `releases/tags/${encodeURIComponent(tag)}`
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || run('gh', ['auth', 'token'])
  const res = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': `heraclitus-cli/${VERSION}`, ...(token ? { authorization: `Bearer ${token}` } : {}) },
  })
  if (res.status === 404) throw new UsageError(`No release ${tag} in ${repo}${token ? '' : ' (for a private repo, set GITHUB_TOKEN)'}.`)
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${repo} ${tag}.`)
  return fromReleaseObject(/** @type {any} */ (await res.json()))
}

/**
 * One version's section of a Keep a Changelog style file: "## [2.4.0] - 2026-12-01", "## v2.4.0", "# 2.4.0".
 * Without a version, the newest section with something in it (an empty "Unreleased" is skipped).
 * @param {string} text @param {string} [version]
 */
export const changelogSection = (text, version) => {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  /** @type {{ heading: string, body: string[] }[]} */
  const sections = []
  for (const line of lines) {
    const h = line.match(/^#{1,3}\s+(.*)$/)
    if (h && /\d+\.\d+|unreleased/i.test(h[1])) sections.push({ heading: h[1].trim(), body: [] })
    else if (sections.length) sections[sections.length - 1].body.push(line)
  }
  const bare = (/** @type {string} */ v) => v.replace(/^v/i, '')
  const pick = version
    ? sections.find(s => new RegExp(`(^|[^\\d.])v?${bare(version).replace(/\./g, '\\.')}(?![\\d.])`, 'i').test(s.heading))
    : sections.find(s => s.body.join('\n').trim())
  if (!pick) return null
  const v = pick.heading.match(/v?(\d+\.\d+[\w.+-]*)/i)
  return { heading: pick.heading, version: v ? v[0] : undefined, body: pick.body.join('\n').trim() }
}

/** @param {string | true} file @param {string} version */
const fromChangelog = (file, version) => {
  const path = typeof file === 'string' ? file : ['CHANGELOG.md', 'changelog.md', 'CHANGES.md', 'HISTORY.md'].find(f => existsSync(f)) || 'CHANGELOG.md'
  if (!existsSync(path)) throw new UsageError(`No ${path} here. Pass the file: --from-changelog docs/CHANGELOG.md`)
  const section = changelogSection(readFileSync(path, 'utf8'), version || undefined)
  if (!section) throw new UsageError(version ? `No section for ${version} in ${path}.` : `No version sections in ${path}.`)
  const ver = version || (/unreleased/i.test(section.heading) ? '' : section.version || '')
  return { title: ver ? `${ver}` : section.heading, ...split(section.body), version: ver || undefined }
}

const fromGit = () => {
  const tag = run('git', ['describe', '--tags', '--abbrev=0'])
  const range = tag ? `${tag}..HEAD` : 'HEAD~30..HEAD'
  const subjects = run('git', ['log', range, '--no-merges', '--pretty=format:%s']).split('\n').map(s => s.trim()).filter(Boolean)
    // Chores, CI, tests, docs and dependency bumps never count as news.
    .filter(s => !/^(chore|ci|test|tests|build|style|docs|refactor)(\(.+?\))?!?:|^bump |^merge |dependabot|renovate/i.test(s))
  if (!subjects.length) throw new UsageError(tag ? `No user-facing commits since ${tag}.` : 'No commits found.')
  return { title: '', summary: subjects.slice(0, 60).map(s => `- ${s}`).join('\n'), details: '' }
}

/** The release from the workflow's event (release: published), for the Action and `--github-event`. */
const fromEvent = () => {
  const path = process.env.GITHUB_EVENT_PATH
  if (!path || !existsSync(path)) return null
  const event = JSON.parse(readFileSync(path, 'utf8'))
  return event.release ? { ...fromReleaseObject(event.release), prerelease: !!event.release.prerelease, draft: !!event.release.draft } : null
}

// --- Sending ---

/** @typedef {{ title?: string, summary?: string, details?: string, version?: string, url?: string, product?: string, repo?: string, path?: string, imageUrls?: string[] }} Payload */

/** @param {Payload} payload @param {{ key: string, api: string, agent: string }} opts */
const send = async (payload, { key, api, agent }) => {
  const res = await fetch(`${api.replace(/\/$/, '')}/api/v1/announce`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}`, 'user-agent': agent },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(300_000),
  }).catch(e => { throw new Error(`Could not reach ${api}: ${e?.cause?.code || e?.message || e}`) })
  const data = /** @type {any} */ (await res.json().catch(() => ({})))
  if (!res.ok) {
    const products = Array.isArray(data?.error?.products) && data.error.products.length ? `\nYour products: ${data.error.products.map((/** @type {any} */ p) => p.name).join(', ')}` : ''
    throw new Error(`${data?.error?.message || `Heraclitus answered ${res.status}.`}${products}`)
  }
  return data
}

/** @param {any} data */
const describe = data => {
  const lines = [`${data.product}: ${data.title}`, data.message]
  if (data.note) lines.push(data.note)
  for (const p of data.posts || []) lines.push(`  ${p.network} (${p.status}): ${String(p.text).split('\n')[0].slice(0, 90)}${String(p.text).length > 90 ? '…' : ''}`)
  lines.push(`Review: ${data.link}`)
  return lines.join('\n')
}

// --- Commands ---

/** @param {Args} args */
const announceCommand = async args => {
  const key = (process.env.HERACLITUS_API_KEY || '').trim()
  const api = str(args, 'api-url') || process.env.HERACLITUS_API_URL || DEFAULT_API
  const repo = str(args, 'repo') || gitRepo()
  const version = str(args, 'version')
  /** @type {Payload & { prerelease?: boolean }} */
  let base = {}
  if (str(args, 'from-release')) base = await fromRelease(str(args, 'from-release'), repo)
  else if (args['from-changelog']) base = fromChangelog(/** @type {string | true} */ (args['from-changelog']), version)
  else if (args['from-git']) base = fromGit()
  else if (args['github-event']) base = fromEvent() || {}
  /** @type {Payload} */
  const payload = Object.fromEntries(Object.entries({
    title: str(args, 'title') || base.title,
    summary: str(args, 'summary') || base.summary,
    details: str(args, 'details') || base.details,
    version: version || base.version,
    url: str(args, 'url') || base.url,
    product: str(args, 'product'),
    repo,
    imageUrls: /** @type {string[] | undefined} */ (args.image),
  }).filter(([, v]) => v && (!Array.isArray(v) || v.length)))
  if (!payload.summary) throw new UsageError('Nothing to send. Give --summary, or --from-release, --from-changelog or --from-git. See heraclitus --help.')
  if (args['dry-run']) { console.log(JSON.stringify(payload, null, 2)); return }
  if (!key) throw new UsageError('Set HERACLITUS_API_KEY. Make a key in Heraclitus: Settings → Developers → New key.')
  if (!args.json) console.error('Writing the posts… (this takes up to a minute)')
  const data = await send(payload, { key, api, agent: `heraclitus-cli/${VERSION} node/${process.versions.node}` })
  console.log(args.json ? JSON.stringify(data, null, 2) : describe(data))
}

/** The workflow `init` writes, and the one in the Action's README. @param {string} [product] */
export const workflow = product => `name: Announce release
on:
  release:
    types: [published]
jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: heraclitus-hq/heraclitus@v1
        with:
          api-key: \${{ secrets.HERACLITUS_API_KEY }}${product ? `\n          product: ${JSON.stringify(product)}` : ''}
`

/** @param {Args} args */
const initCommand = args => {
  const root = run('git', ['rev-parse', '--show-toplevel']) || process.cwd()
  const file = join(root, '.github', 'workflows', 'heraclitus.yml')
  if (existsSync(file) && !args.force) throw new UsageError(`${file} already exists. Use --force to replace it.`)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, workflow(str(args, 'product') || undefined))
  const repo = gitRepo()
  console.log(`Wrote ${file.replace(`${root}/`, '')}.

Next:
  1. Make an API key in Heraclitus: Settings → Developers → New key.
  2. Save it as a repository secret:
       gh secret set HERACLITUS_API_KEY${repo ? ` --repo ${repo}` : ''}
     (or GitHub → Settings → Secrets and variables → Actions → New repository secret)
  3. Commit and push the workflow. Each published release becomes drafts in Heraclitus.

Heraclitus gets only the release's name, notes, tag and link. It never reads your code.`)
}

// --- The GitHub Action ---

const input = (/** @type {string} */ name) => (process.env[`INPUT_${name.toUpperCase()}`] || '').trim()

/** @param {string} name @param {string} value */
const setOutput = (name, value) => {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${name}<<__HX__\n${value}\n__HX__\n`)
}

const actionMain = async () => {
  const key = input('api-key')
  if (!key) throw new Error('Set api-key: ${{ secrets.HERACLITUS_API_KEY }}. Make the key in Heraclitus: Settings → Developers.')
  console.log(`::add-mask::${key}`)
  const release = fromEvent()
  if (release?.draft) { console.log('::notice::Draft releases are not announced.'); return }
  if (release?.prerelease && !/^(true|yes|1)$/i.test(input('prereleases'))) { console.log('::notice::Pre-releases are not announced. Set prereleases: true to send them.'); return }
  /** @type {Payload} */
  const payload = Object.fromEntries(Object.entries({
    title: input('title') || release?.title,
    summary: input('summary') || release?.summary,
    details: input('details') || release?.details,
    version: input('version') || release?.version,
    url: input('url') || release?.url,
    product: input('product'),
    repo: process.env.GITHUB_REPOSITORY,
    path: input('path'),
    imageUrls: input('images').split(/[\s,]+/).filter(u => /^https:\/\//.test(u)),
  }).filter(([, v]) => v && (!Array.isArray(v) || v.length)))
  if (!payload.summary) throw new Error(`No release in this event (${process.env.GITHUB_EVENT_NAME}). Run it on "release: types: [published]", or give title and summary.`)
  console.log(`Sending ${payload.version || payload.title} from ${payload.repo} to Heraclitus (the release text only, no code)…`)
  const data = await send(payload, { key, api: input('api-url') || DEFAULT_API, agent: `heraclitus-action/${VERSION} node/${process.versions.node}` })
  console.log(describe(data))
  setOutput('change-id', data.changeId)
  setOutput('status', data.status)
  setOutput('link', data.link)
  if (data.status === 'not_news') console.log(`::notice::${data.message}`)
  if (process.env.GITHUB_STEP_SUMMARY) {
    const rows = (data.posts || []).map((/** @type {any} */ p) => `| ${p.network} | ${p.status} | ${String(p.text).replace(/\n+/g, ' ').replace(/\|/g, '\\|').slice(0, 160)} |`).join('\n')
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Heraclitus: ${data.title}\n\n${data.message}${data.note ? `\n\n${data.note}` : ''}\n\n${rows ? `| Network | Status | Post |\n|---|---|---|\n${rows}\n\n` : ''}[Review in Heraclitus](${data.link})\n`)
  }
}

// --- Main ---

const main = async () => {
  if (IN_ACTION) return actionMain()
  const args = parseArgs(process.argv.slice(2))
  const [command] = args._
  if (args.version && !command) { console.log(VERSION); return }
  if (!command || args.help || command === 'help') { console.log(HELP); return }
  if (command === 'announce') return announceCommand(args)
  if (command === 'init') return initCommand(args)
  throw new UsageError(`Unknown command "${command}". Try heraclitus --help.`)
}

const isMain = (() => { try { return import.meta.url === new URL(`file://${process.argv[1]}`).href || /heraclitus(\.mjs)?$/.test(process.argv[1] || '') } catch { return true } })()
if (isMain) {
  main().catch(e => {
    const message = e instanceof Error ? e.message : String(e)
    if (IN_ACTION) console.log(`::error::${message.replace(/\n/g, '%0A')}`)
    else console.error(`heraclitus: ${message}`)
    process.exit(e instanceof UsageError ? 2 : 1)
  })
}
