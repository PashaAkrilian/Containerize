FROM node:22-alpine

WORKDIR /app

# Install dependencies first so this layer is cached until package.json changes.
COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src

USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
