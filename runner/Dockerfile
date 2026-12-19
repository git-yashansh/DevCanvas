FROM node:22-bookworm-slim
WORKDIR /opt/dc
RUN npm install --ignore-scripts --no-audit --no-fund vitest@3.2.7 @vitest/coverage-istanbul@3.2.7 react@18 react-dom@18 && npm cache clean --force
COPY worker.mjs ./
USER node
WORKDIR /opt/dc/work
ENTRYPOINT ["timeout", "--kill-after=3s", "305s", "node", "/opt/dc/worker.mjs"]
