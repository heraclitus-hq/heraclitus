# Heraclitus

Social media for developers. Each time you ship, [Heraclitus](https://heraclitus.io) writes one post per network (X, LinkedIn, Bluesky and more) in your product's voice. The posts wait for your approval in the app, by email or in Slack.

**No repo access.** Only the text you send (release notes, a CHANGELOG section or commit subjects) leaves your machine or CI, with your API key. Heraclitus never reads your code.

This repo is both the GitHub Action (`heraclitus-hq/heraclitus@v1`) and the npm package [`@heraclitus-hq/cli`](https://www.npmjs.com/package/@heraclitus-hq/cli) (`npx @heraclitus-hq/cli`). One file, `bin/heraclitus.mjs`, no dependencies, Node 18 or later.

# GitHub Action

## Use it

1. In Heraclitus, open **Settings → Developers → New key**.
2. Save the key as a repository secret named `HERACLITUS_API_KEY`:
   ```sh
   gh secret set HERACLITUS_API_KEY
   ```
3. Add `.github/workflows/heraclitus.yml`:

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

Or run `npx @heraclitus-hq/cli init` in your repo, which writes that file for you.

### Inputs

| Input | What it does |
|---|---|
| `api-key` | Required. Your Heraclitus API key, from a secret. |
| `product` | The product name or id, when this repo isn't set on a product or you have several. |
| `path` | The product's folder in a monorepo, e.g. `apps/web`. |
| `title`, `summary`, `details`, `version`, `url` | Override what the release says, or send something when the workflow doesn't run on a release. |
| `images` | Public `https` links to screenshots, separated by spaces or commas. |
| `prereleases` | `true` to announce pre-releases. Off by default. Drafts are never announced. |

### Outputs

`change-id`, `status` (`waiting`, `posted` or `not_news`) and `link` to review the drafts. The job summary shows each draft.

Re-running the workflow for the same tag doesn't write the posts again. Releases without user-facing detail ("misc fixes") get no posts, and the job says why.


# CLI

## Set up

1. In Heraclitus, open **Settings → Developers → New key** and copy the key.
2. Export it:

```sh
export HERACLITUS_API_KEY=hk_live_...
```

## Announce

```sh
# Say it yourself
npx @heraclitus-hq/cli announce --title "Offline mode" --summary "The app now works without a connection and syncs when you're back."

# A GitHub release: its name, notes, tag and link
npx @heraclitus-hq/cli announce --from-release v2.4.0

# A section of CHANGELOG.md (the newest, or --version v2.4.0)
npx @heraclitus-hq/cli announce --from-changelog

# Commit subjects since the last tag (chores, CI, tests, docs and bumps are left out)
npx @heraclitus-hq/cli announce --from-git
```

Options: `--details`, `--version`, `--url`, `--image <https://…>` (repeatable), `--product <name>` when you have several, `--repo owner/name` (defaults to `git remote origin`, used only to find the product), `--dry-run` to see what would be sent, `--json` for scripts.

Sending the same `--version` twice is ignored, so a retried CI job doesn't write the posts again.

## Write the workflow for you

```sh
npx @heraclitus-hq/cli init
```

writes `.github/workflows/heraclitus.yml`:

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

Then save the key as a repository secret: `gh secret set HERACLITUS_API_KEY`.

## The API

Both call `POST https://app.heraclitus.io/api/v1/announce` with `Authorization: Bearer <key>` and a JSON body `{ title, summary, details?, version?, url?, product?, repo?, imageUrls? }`. The answer has the change id, its status, the drafts and a link to review them. Docs: https://docs.heraclitus.io/setup/github-action
