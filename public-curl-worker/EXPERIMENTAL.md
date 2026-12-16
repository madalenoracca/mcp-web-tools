# TJDFT experimental Worker

Branch: `dev/tjdft-pesquisa-sistematica` only.

Cloudflare Worker: `public-curl-worker-tjdft-dev`. Production Worker `public-curl-worker` is not a target.

Build: `npm run test:curl`.

Deploy: `npx wrangler deploy -c public-curl-worker/wrangler.experimental.jsonc --name public-curl-worker-tjdft-dev`.

Use the experimental MCP endpoint `/mcp` for live validation; do not change the production connector until regression results have been reviewed. Preview builds are disabled for this Worker. No paid plan or additional services are required for the intended trial; observe the runtime's actual free-tier CPU and request limits.
