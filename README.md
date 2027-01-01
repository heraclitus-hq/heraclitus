<p align="center">
  <a href="https://heraclitus.io"><img src="https://heraclitus.io/gh/banner.jpg" alt="Heraclitus: social media for developers" width="100%" /></a>
</p>

<h1 align="center">Heraclitus</h1>

<p align="center">
  <b>You ship. It flows.</b><br />
  Social media for developers. Each release becomes posts for X, LinkedIn and Bluesky, written in your voice, waiting for your approval.<br />
  A GitHub Action and a zero-dependency CLI. <b>No access to your repo.</b>
</p>

<p align="center">
  <a href="https://github.com/marketplace/actions/heraclitus-social-poster"><img src="https://img.shields.io/badge/Marketplace-Heraclitus%20Social%20Poster-1E1A16?style=flat-square&logo=githubactions&logoColor=F3EBDD" alt="GitHub Marketplace" /></a>
  <a href="https://www.npmjs.com/package/@heraclitus-hq/cli"><img src="https://img.shields.io/npm/v/@heraclitus-hq/cli?style=flat-square&color=D9542B&label=npm&logo=npm&logoColor=white" alt="npm version" /></a>
  <a href="#-never-reads-your-code"><img src="https://img.shields.io/badge/repo%20access-none-8B6F4E?style=flat-square" alt="No repo access" /></a>
  <a href="https://heraclitus.io/?ref=badge&p=heraclitus"><img src="https://heraclitus.io/badge.svg" alt="Releases announced by Heraclitus" /></a>
  <a href="#licence"><img src="https://img.shields.io/badge/licence-MIT-5C544B?style=flat-square" alt="MIT" /></a>
</p>

<p align="center">
  <a href="https://github.com/marketplace/actions/heraclitus-social-poster"><img src="https://heraclitus.io/gh/btn-action.png" alt="Use the GitHub Action" height="48" /></a>
  <a href="https://app.heraclitus.io/auth?via=action"><img src="https://heraclitus.io/gh/btn-key.png" alt="Get your API key" height="48" /></a>
  <a href="https://docs.heraclitus.io/setup/github-action"><img src="https://heraclitus.io/gh/btn-docs.png" alt="Read the docs" height="48" /></a>
  <a href="https://heraclitus.io/try"><img src="https://heraclitus.io/gh/btn-try.png" alt="Try it free" height="48" /></a>
</p>

<br />

## ⚡ 30-second start

**1. Save your API key** (Heraclitus → **Settings → Developers → New key**) as a repository secret:

```sh
gh secret set HERACLITUS_API_KEY
```

**2. Add `.github/workflows/heraclitus.yml`:**

```yaml
on:
  release:
    types: [published]
jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: heraclitus-hq/heraclitus@v1
        with:
          api-key: ${{ secrets.HERACLITUS_API_KEY }}
```

That's it. Publish a release and the drafts are waiting for you.

**No GitHub releases?** Send the newest section of your `CHANGELOG.md` from any terminal or CI:

```sh
HERACLITUS_API_KEY=hk_live_... npx @heraclitus-hq/cli announce --from-changelog
```

<p align="center">
  <img src="https://heraclitus.io/gh/flow.jpg" alt="You ship → Heraclitus → drafts in your voice → you approve → posted" width="100%" />
</p>

<br />

## ✨ Why developers use it

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="https://heraclitus.io/gh/pillar-voice.jpg" alt="Writes in your voice" width="100%" />
      <h3>Writes in your voice</h3>
      One post per network, each written for that network, with a card image. It learns from your edits, skips and "Not news", and never writes "excited to announce".
    </td>
    <td width="33%" valign="top">
      <img src="https://heraclitus.io/gh/pillar-approve.jpg" alt="You approve everything" width="100%" />
      <h3>You approve everything</h3>
      Drafts wait for one tap in the app, by email or in Slack. Edit or skip any of them. Nothing is posted until you say so, unless you turn on auto-posting.
    </td>
    <td width="33%" valign="top">
      <a id="-never-reads-your-code"></a>
      <img src="https://heraclitus.io/gh/pillar-private.jpg" alt="Never reads your code" width="100%" />
      <h3>Never reads your code</h3>
      Only the text you send (release notes, a CHANGELOG section or commit subjects) leaves your CI, with your API key. No GitHub app, no tokens, no clone.
    </td>
  </tr>
</table>

Releases without user-facing detail ("misc fixes") get no posts, and the job says why. Re-running the workflow for the same tag never writes the posts twice.

<br />

## 🧩 GitHub Action

```yaml
- uses: heraclitus-hq/heraclitus@v1
  with:
    api-key: ${{ secrets.HERACLITUS_API_KEY }}
```

Or let the CLI write the workflow for you: `npx @heraclitus-hq/cli init`.

### Inputs

| Input | What it does |
|---|---|
| `api-key` | **Required.** Your Heraclitus API key, from a secret. |
| `product` | The product name or id, when this repo isn't set on a product or you have several. |
| `path` | The product's folder in a monorepo, e.g. `apps/web`. |
| `title`, `summary`, `details`, `version`, `url` | Override what the release says, or send something when the workflow doesn't run on a release. |
| `images` | Public `https` links to screenshots, separated by spaces or commas. |
| `prereleases` | `true` to announce pre-releases. Off by default. Drafts are never announced. |

### Outputs

| Output | What it holds |
|---|---|
| `change-id` | The change's id in Heraclitus. |
| `status` | `waiting` (drafts wait for approval), `posted` or `not_news`. |
| `link` | Where to review the drafts. |

The job summary shows each draft.

<details>
<summary><b>Monorepo: one workflow per app</b></summary>

```yaml
- uses: heraclitus-hq/heraclitus@v1
  with:
    api-key: ${{ secrets.HERACLITUS_API_KEY }}
    path: apps/web
```
</details>

<details>
<summary><b>Not on a release: announce from any workflow</b></summary>

```yaml
on:
  workflow_dispatch:
jobs:
  announce:
    runs-on: ubuntu-latest
    steps:
      - uses: heraclitus-hq/heraclitus@v1
        with:
          api-key: ${{ secrets.HERACLITUS_API_KEY }}
          title: Offline mode
          summary: The app now works without a connection and syncs when you're back.
          version: v2.4.0
          images: https://example.com/offline.png
```
</details>

<details>
<summary><b>Use the outputs in a later step</b></summary>

```yaml
- uses: heraclitus-hq/heraclitus@v1
  id: heraclitus
  with:
    api-key: ${{ secrets.HERACLITUS_API_KEY }}
- run: echo "Review the drafts at ${{ steps.heraclitus.outputs.link }}"
  if: steps.heraclitus.outputs.status == 'waiting'
```
</details>

<br />

## ⌨️ CLI

```sh
export HERACLITUS_API_KEY=hk_live_...   # Settings → Developers → New key
```

```sh
# Say it yourself
npx @heraclitus-hq/cli announce --title "Offline mode" --summary "The app now works without a connection and syncs when you're back."

# A GitHub release: its name, notes, tag and link
npx @heraclitus-hq/cli announce --from-release v2.4.0

# A section of CHANGELOG.md (the newest, or --version v2.4.0)
npx @heraclitus-hq/cli announce --from-changelog

# Commit subjects since the last tag (chores, CI, tests, docs and bumps are left out)
npx @heraclitus-hq/cli announce --from-git

# Write .github/workflows/heraclitus.yml for you
npx @heraclitus-hq/cli init
```

Sending the same `--version` twice is ignored, so a retried CI job doesn't write the posts again.

<details>
<summary><b>All options</b></summary>

**Where the text comes from** (pick one, or give `--title` and `--summary`)

| Option | What it does |
|---|---|
| `--from-release <tag\|latest>` | A GitHub release: its name, notes, tag and link |
| `--from-changelog [file]` | A section of `CHANGELOG.md` (`--version`, else the newest) |
| `--from-git` | Commit subjects since the last tag |

**Announce**

| Option | What it does |
|---|---|
| `--title <text>` | A short name for what shipped |
| `--summary <text>` | What users can now do, in a sentence or three |
| `--details <text>` | More context (why it matters, limits) |
| `--version <tag>` | The version, e.g. `v2.4.0` (re-sending one is ignored) |
| `--url <https://…>` | A public link: release notes, docs |
| `--image <https://…>` | A public screenshot to attach (repeatable) |
| `--product <name\|id>` | Which product, when you have several |
| `--repo <owner/name>` | Matches the product (default: `git remote origin`; used only to find the product) |
| `--dry-run` | Print what would be sent, send nothing |
| `--json` | Print Heraclitus's answer as JSON, for scripts |

**Init**

| Option | What it does |
|---|---|
| `--product <name>` | Written into the workflow |
| `--force` | Overwrite an existing workflow file |

**Environment**

| Variable | What it does |
|---|---|
| `HERACLITUS_API_KEY` | Your key (Settings → Developers in Heraclitus) |
| `HERACLITUS_API_URL` | Default `https://app.heraclitus.io` |
| `GITHUB_TOKEN` | Optional, for `--from-release` on private repos |

One file, `bin/heraclitus.mjs`, no dependencies, Node.js 18 or later.
</details>

<br />

## 🔗 The API

The Action and the CLI both make one call:

```http
POST https://app.heraclitus.io/api/v1/announce
Authorization: Bearer <key>
Content-Type: application/json

{ "title": "Offline mode", "summary": "The app now works without a connection.", "version": "v2.4.0" }
```

The body is `{ title, summary, details?, version?, url?, product?, repo?, imageUrls? }`. The answer has the change id, its status, the drafts and a link to review them. Full reference: **[docs.heraclitus.io](https://docs.heraclitus.io/setup/github-action)**.

<br />

## ❓ FAQ

<details>
<summary><b>Does Heraclitus see my code?</b></summary>

No. The Action and the CLI send only the text of your release notes, a CHANGELOG section or commit subjects, with your API key. Nothing is cloned and no token for your repository is shared. It's all in one readable file, [`bin/heraclitus.mjs`](bin/heraclitus.mjs). More on the [Security page](https://heraclitus.io/security).
</details>

<details>
<summary><b>Which networks does it post to?</b></summary>

X, LinkedIn, Threads, Bluesky, DEV, Discord, Mastodon and Slack today, with more coming. You connect each account in Heraclitus through the network's own sign-in; we never see your passwords.
</details>

<details>
<summary><b>Will it post without asking me?</b></summary>

Not unless you turn that on. By default every post waits for your approval in the app, by email or in Slack. Approved posts wait 30 seconds with an Undo button before they go out.
</details>

<details>
<summary><b>What does it cost?</b></summary>

Nothing during early access, and this Action and CLI are free and open source (MIT). Paid plans come later, and you will be told the price before anything applies to you. See the [FAQ](https://heraclitus.io/faq).
</details>

<details>
<summary><b>How does it know what is news?</b></summary>

It announces features and skips chores, tests, CI, docs and dependency bumps. A release with nothing user-facing comes back as `not_news`, and the job summary says why.
</details>

<details>
<summary><b>Where do I get an API key?</b></summary>

[Sign in with GitHub](https://app.heraclitus.io/auth?via=action): the API key is on the first screen. Already set up? **Settings → Developers → New key**. New here? [Try it free](https://heraclitus.io/try).
</details>

<br />

## 🆘 Support

- Docs: [docs.heraclitus.io](https://docs.heraclitus.io/setup/github-action) · [CLI](https://docs.heraclitus.io/setup/cli)
- Email: [support@heraclitus.io](mailto:support@heraclitus.io)
- Website: [heraclitus.io](https://heraclitus.io)

<a id="licence"></a>

<br />

## Licence

MIT © [Heraclitus](https://heraclitus.io)

<p align="center">
  <a href="https://heraclitus.io"><img src="https://heraclitus.io/brand/logo-mark.svg" alt="Heraclitus" height="36" /></a>
</p>
