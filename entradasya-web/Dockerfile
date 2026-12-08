# syntax=docker/dockerfile:1

# ==============================================================================
# ETAPA 1: builder (compila la SPA de React + Vite a archivos estáticos)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

# Configura pnpm (misma versión del CI) y su directorio de caché
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# Copia primero los manifiestos para aprovechar la caché de capas de Docker
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile

# Copia el código fuente y genera el bundle estático en dist/
COPY . .
RUN pnpm build

# ==============================================================================
# ETAPA 2: runner (Alpine mínimo + Nginx sin módulos extra, ~12 MB)
# ==============================================================================
FROM alpine:3.24 AS runner

# Instala únicamente nginx (sin módulos extra) y elimina apk (estilo distroless)
RUN apk add --no-cache nginx=~1.30 \
  && rm -rf /etc/nginx/http.d /var/www/localhost /sbin/apk /etc/apk /lib/apk /usr/share/apk /var/cache/apk

# Copia la configuración de Nginx (SPA + headers de seguridad + reverse proxy)
COPY --chown=nginx:nginx nginx.conf /etc/nginx/nginx.conf

# Copia únicamente los archivos estáticos compilados desde builder
COPY --from=builder --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Ejecuta Nginx con usuario no-root
USER nginx

# Puerto no privilegiado de Nginx
EXPOSE 8080

# Verificación periódica de salud del frontend
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:8080/health"]

# Arranca Nginx en primer plano (PID 1)
CMD ["nginx", "-g", "daemon off;"]
