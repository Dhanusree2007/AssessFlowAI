import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

function buildPoolerSafeDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    if (!u.searchParams.has("pgbouncer")) u.searchParams.set("pgbouncer", "true");
    if (!u.searchParams.has("connection_limit")) u.searchParams.set("connection_limit", "3");
    if (!u.searchParams.has("pool_timeout")) u.searchParams.set("pool_timeout", "30");
    if (!u.searchParams.has("connect_timeout")) u.searchParams.set("connect_timeout", "30");
    return u.toString();
  } catch {
    return raw;
  }
}

const TRANSIENT_CODES = new Set(["P1001", "P1017", "P2024"]);

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; name?: string; message?: string };
  if (e.code && TRANSIENT_CODES.has(e.code)) return true;
  if (e.name === "PrismaClientInitializationError") return true;
  const msg = (e.message ?? "").toLowerCase();
  return (
    msg.includes("can't reach database server") ||
    msg.includes("server has closed the connection") ||
    msg.includes("timed out fetching a new connection")
  );
}

function createPrismaClient() {
  const datasourceUrl = buildPoolerSafeDatabaseUrl();
  const base = new PrismaClient({
    ...(datasourceUrl ? { datasources: { db: { url: datasourceUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          let lastErr: unknown;
          for (let attempt = 0; attempt < 4; attempt++) {
            try {
              return await query(args);
            } catch (err: unknown) {
              lastErr = err;
              if (isTransientDbError(err) && attempt < 3) {
                await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
                await base.$connect().catch(() => {});
                continue;
              }
              throw err;
            }
          }
          throw lastErr;
        },
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
