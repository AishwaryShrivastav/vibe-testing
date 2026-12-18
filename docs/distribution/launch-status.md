# Launch and distribution status

## Release channels

Use the links below to check the latest release. A source version can precede its registry publication. Match the npm version, both MCP manifest versions, the tag and the desktop bundle before updating a team's pin.

| Channel | Verification |
| --- | --- |
| Source and desktop bundle | [GitHub Releases](https://github.com/AishwaryShrivastav/vibe-testing/releases/latest) and [release checks](https://github.com/AishwaryShrivastav/vibe-testing/actions/workflows/ci.yml) |
| Product site | [TFG site](https://testing.tfgstudio.com/) and [GitHub Pages workflow](https://github.com/AishwaryShrivastav/vibe-testing/actions/workflows/pages.yml) |
| npm | [Latest package](https://registry.npmjs.org/vibe-testing/latest) |
| MCP Registry | [Latest entry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.AishwaryShrivastav%2Fvibe-testing/versions/latest) |

## December 18, 2026

[0.7.1](https://github.com/AishwaryShrivastav/vibe-testing/releases/tag/v0.7.1) corrects the stdio launch arguments in the registry. The [npm metadata](https://registry.npmjs.org/vibe-testing/0.7.1) and [versioned manifest](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.AishwaryShrivastav%2Fvibe-testing/versions/0.7.1) identify the release. On an older installation, verify that the editor runs `npx -y vibe-testing@latest --mcp`.

### Case reporting release

[Version 0.7.0](https://github.com/AishwaryShrivastav/vibe-testing/releases/tag/v0.7.0) ships 15 tools. The [tag workflow](https://github.com/AishwaryShrivastav/vibe-testing/actions/runs/50328208546) records the npm and MCP Registry steps. Verify [npm 0.7.0](https://registry.npmjs.org/vibe-testing/0.7.0) and [MCP Registry 0.7.0](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.AishwaryShrivastav%2Fvibe-testing/versions/0.7.0) directly. The GitHub release includes the MCPB and its SHA-256 checksum.

Both Node 20 and 22 passed 752 checks with one platform-specific skip. The container and desktop handshake passed. The [public example](https://testing.tfgstudio.com/first-test.md) passed on desktop and phone with full and reduced motion against the live TFG site. GitHub Pages hosts the repository site. The public domain redirects to TFG.

[Smithery retired its API and accounts](https://www.smithery.ai/future) on October 31. The earlier listing now returns 404. Use GitHub Releases for the MCPB.

## External submissions recorded on October 15, 2026

These historical notes record submissions and decisions at the time. Recheck each listing before taking action.


These are external gates. Keep them open and do not create duplicates.

| Directory | State | Link |
| --- | --- | --- |
| awesome-mcp-servers | Merged 2026-09-21 | [PR #14575](https://github.com/punkpeye/awesome-mcp-servers/pull/14575) |
| awesome-ai-testing | Open; mergeable; `awesome-lint` check passed; no maintainer decision yet | [PR #142](https://github.com/tugkanboz/awesome-ai-testing/pull/142) |
| awesome-testing-tools | Open; mergeable; no maintainer decision yet | [PR #148](https://github.com/ZoranPandovski/awesome-testing-tools/pull/148) |
| Cline marketplace | Open submission issue | [Issue #2554](https://github.com/cline/mcp-marketplace/issues/2554) |
| agent-plugins directory | Open submission issue | [Issue #134](https://github.com/dmgrok/agent-plugins/issues/134) |
| Awesome Playwright | Submitted 2026-10-15; PR open and mergeable | [PR #243](https://github.com/mxschmitt/awesome-playwright/pull/243) |
| TheJambo awesome-testing | Submitted 2026-10-15; PR open and mergeable; dead-link check passed | [PR #301](https://github.com/TheJambo/awesome-testing/pull/301) |
| mcpHQ awesome-mcp-servers | Submitted 2026-10-15; PR open and mergeable; local validation and generated-file checks passed | [PR #263](https://github.com/mcpHQ/awesome-mcp-servers/pull/263) |
| MCP.Directory | Submitted 2026-10-15; accepted for review, with publication promised within 24 hours; no public listing URL yet | [Submission page](https://mcp.directory/submit) |
| mcpservers.org | Submitted 2026-10-15 on the free plan; confirmation says review within 2 weeks; no public listing URL yet | [Submission page](https://mcpservers.org/submit) |
| mcp.tc | Submitted 2026-10-15; server found, awaiting human approval; proposed listing URL is inactive until approval | [Submission status](https://mcp.tc/s/SIEStnNOmnwNesuW) |
| Reddit r/SideProject | Published and verified by the founder on 2026-10-15; no repost or crosspost made here | [Launch post](https://www.reddit.com/r/SideProject/comments/1x6chh1/i_built_a_free_browser_testing_tool_that_shows/) |
| X personal profile | Published 2026-10-15; a single build note with a product link, no engagement request | [Post](https://x.com/aishshrivastava/status/2110778188058263700) |
| X Build in Public community | Published 2026-10-15; a practical note on MCPB and Smithery tool schemas, with no product link or engagement request | [Community post](https://x.com/aishshrivastava/status/2110781857382171119) |
| X source links | GitHub and npm links added as a reply to the existing personal launch post | [Reply](https://x.com/aishshrivastava/status/2110781956246143328) |
| PulseMCP | New submissions temporarily paused by the operator; no submission made | [Submission page](https://www.pulsemcp.com/submit) |
| Smithery | Published 2026-10-15; release `c1db8194-5e67-49b6-9894-69e2e40c3ba4` succeeded with 14 tools and a downloadable local bundle | [Live listing](https://smithery.ai/servers/aish/vibe-testing) |
| Cursor Marketplace | Publisher application submitted 2026-10-15 under Tech For Good; on-screen receipt says review pending, with no public listing yet | [Publisher portal](https://cursor.com/marketplace/publish) |
| Claude plugin directory | Submitted 2026-10-15; earlier revision passed security scan, content-policy review pending; current `main` was detected for a new scan. No public listing yet. The listing's captured privacy-policy field still says “No value” | [Submission status](https://claude.ai/directory/manage/plugins/d502008f-fa6e-425a-bb78-14dd84cecd29) |

Cursor Marketplace has a publisher application in review, but no public plugin listing. The Claude plugin directory submission is in content-policy review; its code scan sees current `main`, but its listing details captured an empty privacy field. Smithery is published. PulseMCP is paused by its operator. The prepared copy and exact form steps are in [marketplace-listings.md](marketplace-listings.md). The current GTM campaign defers mcp.so's paid submission until user demand is established. AgentoolRank's free form failed twice with a server error, and testingtools.ai's submission page rendered without a form. AllMCPs requires agreement to its binding Terms on submission, so it was left unsubmitted. MCPVault, MCP Market, MCP Harbor, and MCPRepository already list vibe-testing; no duplicate was sent. No individual outreach or paid placement was used.
