// Served at /.well-known/mcp.json: the MCP "Server Card" that crawling agents and MCP
// directories read to auto-discover this server and how to connect to it. Same origin as
// the endpoint it describes (required). Shape follows the MCP Registry server schema
// (2025-12-11); kept to the verified-safe fields only. Mirrors the repo-root server.json,
// which is the copy published to the official MCP Registry.
export const revalidate = 86400;

// Apex host is canonical for the MCP endpoint (www 405s), so don't use the www fallback.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://bountyindex.in';

export async function GET(): Promise<Response> {
  const card = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json',
    name: 'io.github.Varun2024/bounty-index',
    title: 'bounty.index',
    description:
      'Searchable index of public bug bounty programs, scopes, and payouts across every major platform.',
    repository: { url: 'https://github.com/Varun2024/Bounty-index', source: 'github' },
    version: '0.2.0',
    remotes: [{ type: 'streamable-http', url: `${SITE_URL}/api/mcp/v2` }],
  };

  return new Response(JSON.stringify(card, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400',
    },
  });
}
