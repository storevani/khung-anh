FROM node:20-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl curl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY prisma ./prisma/
RUN npx prisma generate

COPY . .
RUN npm run build
RUN mkdir -p /app/data/photos

ENV NODE_ENV=production
ENV PORT=3000
ENV DATABASE_URL="file:/app/data/app.db"

EXPOSE 3000

CMD ["sh", "-c", "npx prisma db push --skip-generate && npx next start -p 3000"]
