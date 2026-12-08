# syntax=docker/dockerfile:1

# ==============================================================================
# ETAPA 1: builder (compilación y limpieza profunda de dependencias)
# ==============================================================================
FROM node:22-alpine AS builder
WORKDIR /app

# Configura pnpm (misma versión del CI), caché y hoist para exponer multer en runtime
ENV PNPM_HOME="/pnpm"
ENV PNPM_STORE_DIR="/pnpm/store"
ENV PATH="$PNPM_HOME:$PATH"
ENV npm_config_shamefully_hoist=true
RUN corepack enable && corepack prepare pnpm@10.15.1 --activate

# Copia primero los manifiestos para aprovechar la caché de capas de Docker
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --frozen-lockfile

# Compila Prisma + NestJS, poda devDependencies y elimina archivos no usados en runtime CJS/PostgreSQL
COPY . .
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build" pnpm build \
  && pnpm prune --prod \
  && find dist -type f \( -name '*.map' -o -name '*.d.ts' -o -name '*.tsbuildinfo' \) -delete \
  && rm -rf \
    node_modules/.pnpm/prisma@* \
    node_modules/.pnpm/@prisma+studio* \
    node_modules/.pnpm/@prisma+engines* \
    node_modules/.pnpm/@prisma+migrate* \
    node_modules/.pnpm/@prisma+dev* \
    node_modules/.pnpm/@prisma+fetch-engine* \
    node_modules/.pnpm/@prisma+query-plan-executor* \
    node_modules/.pnpm/@prisma+streams-local* \
    node_modules/.pnpm/@prisma+get-platform* \
    node_modules/.pnpm/@electric-sql+pglite* \
    node_modules/.pnpm/typescript@* \
    node_modules/.pnpm/effect@* \
    node_modules/.pnpm/react@* \
    node_modules/.pnpm/react-dom@* \
    node_modules/.pnpm/elkjs@* \
    node_modules/.pnpm/fast-check@* \
    node_modules/.pnpm/jiti@* \
    node_modules/.pnpm/@visx+* \
    node_modules/.pnpm/remeda@* \
    node_modules/.pnpm/mysql2@* \
    node_modules/.pnpm/ajv@* \
    node_modules/.pnpm/find-my-way@* \
    node_modules/.pnpm/valibot@* \
    node_modules/.pnpm/@types+* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*sqlserver* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*cockroachdb* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*mysql* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*sqlite* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*small* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*wasm-compiler-edge* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*index-browser* \
    node_modules/.pnpm/@prisma+client*/node_modules/@prisma/client/runtime/*.mjs \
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

# Instala solo Node.js, crea usuario no-root, prepara storage y elimina apk (estilo distroless)
RUN apk add --no-cache nodejs=~22 \
  && addgroup -g 1000 -S node \
  && adduser -u 1000 -S node -G node \
  && mkdir -p /app/storage/event-images /app/storage/venue-maps \
  && chown -R node:node /app/storage \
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

# Puerto interno del microservicio de eventos
EXPOSE 3002

# Verificación periódica de salud del contenedor
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:3002/health/live"]

# Arranca Node directamente (PID 1) para recibir SIGTERM y cerrar conexiones limpiamente
CMD ["node", "dist/src/main.js"]
