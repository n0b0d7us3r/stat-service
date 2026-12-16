FROM node:22-alpine

RUN apk add --no-cache python3 make g++ tzdata

WORKDIR /app

COPY backend/package.json backend/package-lock.json* ./
RUN npm install

COPY backend/tsconfig.json ./
COPY backend/src ./src
COPY backend/scripts ./scripts
RUN npm run build

ENV DATA_DIR=/data
ENV PORT=9000

RUN mkdir -p /data/users

EXPOSE 9000

CMD ["node", "dist/index.js"]