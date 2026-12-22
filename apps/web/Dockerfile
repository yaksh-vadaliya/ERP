FROM node:22-alpine AS builder
WORKDIR /app

ARG PUBLIC_API_URL=/api/v1
ENV PUBLIC_API_URL=$PUBLIC_API_URL

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY apps/web/package*.json ./apps/web/

RUN npm ci --workspace=@erp/shared --workspace=@erp/web

COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

RUN npm run build --workspace=@erp/shared && npm run build --workspace=@erp/web

FROM nginx:1.27-alpine
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
