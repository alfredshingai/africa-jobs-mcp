# Streamable HTTP endpoint for the MCP server, with the committed index baked in.
#   docker build -t africa-jobs-mcp .
#   docker run --rm -p 8787:8787 africa-jobs-mcp
#   POST http://127.0.0.1:8787/mcp
# To serve a fresher index, mount a directory containing jobs.json and descriptions.json at /data
# (AFRICA_JOBS_DATA_DIR) or rebuild the image after the daily crawl commits.
FROM node:24-alpine

# Workday's edge serves ordinary HTTP clients but not Node's TLS fingerprint, so the crawler's requests to
# *.myworkdayjobs.com go through curl. The server itself never makes requests; curl is only needed if the
# image is also used to run the crawl.
RUN apk add --no-cache curl

WORKDIR /app
ENV NODE_ENV=production
COPY package.json ./
COPY lib ./lib
COPY scripts ./scripts
COPY sources ./sources
COPY data ./data

EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:8787/health >/dev/null || exit 1

CMD ["node", "scripts/serve-http.mjs", "--host", "0.0.0.0", "--port", "8787"]
