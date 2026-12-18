# MCPB bundle

The MCPB build packages the local stdio server for Claude Desktop and compatible hosts. It does not publish anything.

## Build and verify

```bash
npm ci
npm run build:mcpb
```

The command builds TypeScript, installs locked production dependencies in a clean staging directory, validates the manifest with `@anthropic-ai/mcpb@2.1.2`, checks the server handshake and all 15 tools, packs the bundle, and inspects the result. The artifact is written to `artifacts/vibe-testing-<version>.mcpb`.

The package version comes from `package.json`. Keep `mcpb/manifest.json` on the same version; the test suite rejects version drift.

## Install

Open the `.mcpb` file with a host that supports MCPB. Claude Desktop accepts local bundles from Settings, Extensions, Advanced settings.

The server starts without an API key. Browser runs need Playwright Chromium once on each machine:

```bash
npx vibe-testing@latest install-browser
```

Playwright keeps Chromium outside the npm dependency tree. The current bundle omits that platform-specific download, which keeps one artifact usable on macOS, Windows, and Linux.

## Distribution

Download the signed-off build from [GitHub Releases](https://github.com/AishwaryShrivastav/vibe-testing/releases/latest). Use the matching version of `install-browser` when installing an older bundle.

[Smithery retired the publishing API, accounts and CLI](https://www.smithery.ai/future) on October 31, 2026. Earlier Smithery submissions are historical.
