# syntax=docker/dockerfile:1

# ==============================================================================
# ETAPA 1: builder (compilación y limpieza profunda de dependencias)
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

# Compila NestJS, poda devDependencies y elimina bundles ESM/src/tipos no usados en runtime CJS
COPY . .
RUN pnpm build \
  && pnpm prune --prod \
  && find dist -type f \( -name '*.map' -o -name '*.d.ts' -o -name '*.tsbuildinfo' \) -delete \
  && rm -rf \
    node_modules/.pnpm/@types+* \
    node_modules/.pnpm/rxjs@*/node_modules/rxjs/dist/bundles \
    node_modules/.pnpm/rxjs@*/node_modules/rxjs/dist/esm \
    node_modules/.pnpm/rxjs@*/node_modules/rxjs/dist/esm5 \
    node_modules/.pnpm/rxjs@*/node_modules/rxjs/src \
    node_modules/.pnpm/class-validator@*/node_modules/class-validator/esm5 \
    node_modules/.pnpm/class-validator@*/node_modules/class-validator/esm2015 \
    node_modules/.pnpm/class-transformer@*/node_modules/class-transformer/esm5 \
    node_modules/.pnpm/class-transformer@*/node_modules/class-transformer/esm2015 \
  && find node_modules -type f \( -name '*.map' -o -name '*.d.ts' -o -name '*.d.mts' -o -name '*.d.cts' -o -name '*.md' \) -delete

# ==============================================================================
# ETAPA 2: runner (imagen final ultra-liviana y segura para producción)
# ==============================================================================
FROM alpine:3.21 AS runner
WORKDIR /app

# Instala solo el binario de Node.js, crea usuario no-root y elimina apk (estilo distroless)
RUN apk add --no-cache nodejs=~22 \
  && addgroup -g 1000 -S node \
  && adduser -u 1000 -S node -G node \
  && rm -rf /sbin/apk /etc/apk /lib/apk /usr/share/apk /var/cache/apk

# Entorno de producción y límite de memoria del heap V8
ENV NODE_ENV=production
ENV NODE_OPTIONS="--max-old-space-size=256"

# Copia desde builder solo lo indispensable para ejecutar, asignando dueño al usuario no-root
COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist

# Ejecuta el contenedor sin privilegios de root
USER node

# Puerto interno del microservicio de notificaciones
EXPOSE 3006

# Verificación periódica de salud del contenedor
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:3006/health/live"]

# Arranca Node directamente (PID 1) para recibir SIGTERM y cerrar conexiones limpiamente
CMD ["node", "dist/main.js"]
