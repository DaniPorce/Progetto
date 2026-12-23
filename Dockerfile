FROM node:22-slim

WORKDIR /app
ENV NODE_ENV=production
ENV DB_PATH=/app/data/project.db

COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY public ./public
COPY server.js dao.js ./

RUN mkdir -p /app/data && chown -R node:node /app
USER node

VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node", "server.js"]
