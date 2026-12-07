# Publishing the MCP server to registries (manual runbook)

Goal: make the bounty.index MCP server (`https://bountyindex.in/api/mcp/v2`) discoverable
so agents and their builders find it, not just those we tell. The server card
(`/.well-known/mcp.json`) and `server.json` (repo root) are already in the codebase; this
runbook covers the steps that need interactive auth and so can't be automated here.

Source of truth: `server.json` at the repo root. The official registry stores metadata only
and makes no durability promise, so keep that file in version control (it is).

## 1. Official MCP Registry (registry.modelcontextprotocol.io)

This is the hub the other directories ingest from, so do it first.

Windows / PowerShell:

```powershell
# Install the publisher CLI (adjust arch if arm64). Move mcp-publisher.exe onto PATH after extract.
# https://github.com/modelcontextprotocol/registry/releases  (mcp-publisher_windows_amd64.tar.gz)

mcp-publisher validate        # validates ./server.json against the schema
mcp-publisher login github    # device flow: open https://github.com/login/device, enter the code
mcp-publisher publish         # reads ./server.json, uploads the record
```

Notes:
- `name` is `io.github.Varun2024/bounty-index`. GitHub auth only lets you publish under
  `io.github.<your-username>/...`, so the GitHub login must be the `Varun2024` account.
- Remote-only server: no npm package, no `mcpName` in package.json needed. `server.json`
  uses a `remotes` entry (not `packages`).
- Verify after publish:
  ```powershell
  Invoke-RestMethod "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.Varun2024/bounty-index"
  ```
- Alternative namespace: DNS auth (`mcp-publisher login dns`) would allow a `bountyindex.in`
  reverse-domain namespace since we own the domain. GitHub auth is simpler; switch only if we
  want the name under the domain instead of the GitHub org.

## 2. Third-party directories

Many ingest from the official registry automatically once step 1 is done. Check each a day
later; submit manually only if still missing.

- PulseMCP (pulsemcp.com) — submission form / auto-crawl.
- Smithery (smithery.ai) — GitHub-based listing; remote servers supported.
- mcp.so — submission form.
- Glama (glama.ai/mcp/servers) — auto-crawls GitHub + registry.

For any that ask for a URL, give the server card: `https://bountyindex.in/.well-known/mcp.json`.

## 3. Keep in sync

When tools/version change, bump `version` in BOTH `server.json` and
`app/.well-known/mcp.json/route.ts`, then re-run `mcp-publisher publish`. The card redeploys
with the site automatically.
