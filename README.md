# Heraclitus Announce

Social media for developers. Each time you publish a release, [Heraclitus](https://heraclitus.io) writes one post per network (X, LinkedIn, Bluesky and more) in your product's voice. The posts wait for your approval in the app, by email or in Slack.

**No repo access.** The action sends only the release's name, notes, tag and link, with your API key. Heraclitus never reads your code.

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
      - uses: heraclitus-hq/announce@v1
        with:
          api-key: ${{ secrets.HERACLITUS_API_KEY }}
```

Or run `npx heraclitus init` in your repo, which writes that file for you.

## Inputs

| Input | What it does |
|---|---|
| `api-key` | Required. Your Heraclitus API key, from a secret. |
| `product` | The product name or id, when this repo isn't set on a product or you have several. |
| `path` | The product's folder in a monorepo, e.g. `apps/web`. |
| `title`, `summary`, `details`, `version`, `url` | Override what the release says, or send something when the workflow doesn't run on a release. |
| `images` | Public `https` links to screenshots, separated by spaces or commas. |
| `prereleases` | `true` to announce pre-releases. Off by default. Drafts are never announced. |

## Outputs

`change-id`, `status` (`waiting`, `posted` or `not_news`) and `link` to review the drafts. The job summary shows each draft.

Re-running the workflow for the same tag doesn't write the posts again. Releases without user-facing detail ("misc fixes") get no posts, and the job says why.

## Without GitHub Actions

The same thing from any terminal or CI:

```sh
export HERACLITUS_API_KEY=hk_live_...
npx heraclitus announce --from-release v2.4.0
npx heraclitus announce --from-changelog
npx heraclitus announce --title "Offline mode" --summary "The app now works without a connection."
```

Docs: https://docs.heraclitus.io/setup/github-action
