import { PrismaClient } from "@prisma/client";
import { InMemoryStore, createModelHandler, inMemoryPrisma, memoryStore, modelMapping } from "./inMemoryStore";

export { inMemoryPrisma };

declare global {
  var prismaGlobal: PrismaClient | undefined;
}

function getPooledDatabaseUrl(): string | undefined {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl || rawUrl.includes("localhost")) return rawUrl;

  try {
    const url = new URL(rawUrl);
    // Auto-route Supabase pooler to transaction mode (port 6543) for serverless environments
    if (url.host.includes("pooler.supabase.com") && url.port === "5432") {
      url.port = "6543";
      url.searchParams.set("pgbouncer", "true");
    }

    if (!url.searchParams.has("connection_limit")) {
      url.searchParams.set("connection_limit", "3");
    }
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "20");
    }
    if (!url.searchParams.has("connect_timeout")) {
      url.searchParams.set("connect_timeout", "15");
    }
    if (url.port === "6543" && !url.searchParams.has("pgbouncer")) {
      url.searchParams.set("pgbouncer", "true");
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

// Initialize native PrismaClient with global caching across all environments
let realPrisma: PrismaClient | null = null;
try {
  const pooledUrl = getPooledDatabaseUrl();
  if (pooledUrl && !pooledUrl.includes("localhost")) {
    realPrisma =
      globalThis.prismaGlobal ??
      new PrismaClient({
        datasources: {
          db: {
            url: pooledUrl,
          },
        },
      });
    globalThis.prismaGlobal = realPrisma;
  }
} catch (err: any) {
  console.warn("[AI Studio] Real database connection failed. Falling back to in-memory store. Error:", err?.message || err);
}

// Proxied prisma export: tries real prisma first if initialized, falls back to in-memory store seamlessly
export const prisma: PrismaClient = new Proxy(
  {},
  {
    get: (_, prop: string) => {
      if (prop === "$disconnect") {
        return async () => {};
      }
      if (prop === "$queryRaw" || prop === "$queryRawUnsafe") {
        return async (query: any) => {
          if (realPrisma) {
            try {
              return await (realPrisma as any)[prop](query);
            } catch {
              // fallback
            }
          }
          return [];
        };
      }
      if (prop === "$executeRaw" || prop === "$executeRawUnsafe") {
        return async (query: any) => {
          if (realPrisma) {
            try {
              return await (realPrisma as any)[prop](query);
            } catch {
              // fallback
            }
          }
          return 1;
        };
      }

      // Check model name
      const collectionKey = modelMapping[prop] || (modelMapping[prop.toLowerCase()] as keyof InMemoryStore);
      if (collectionKey) {
        const handler = createModelHandler(collectionKey);
        if (realPrisma && (realPrisma as any)[prop]) {
          return new Proxy((realPrisma as any)[prop], {
            get: (target, method: string) => {
              return async (...args: any[]) => {
                try {
                  const timeoutPromise = new Promise((_, reject) =>
                    setTimeout(() => reject(new Error("Supabase Database connection timed out after 8s")), 8000)
                  );
                  const result = await Promise.race([(target as any)[method](...args), timeoutPromise]);
                  
                  // Cache successful reads into local memory store as seamless offline backup
                  if (method === "findMany" && Array.isArray(result) && result.length > 0) {
                    (memoryStore as any)[collectionKey] = [...result];
                  } else if (method === "findFirst" && result) {
                    const existing = (memoryStore as any)[collectionKey] || [];
                    const idx = existing.findIndex((item: any) => (item.id && item.id === result.id) || (item.email && item.email === result.email));
                    if (idx >= 0) existing[idx] = result;
                    else existing.push(result);
                    (memoryStore as any)[collectionKey] = existing;
                  }
                  
                  return result;
                } catch (err: any) {
                  console.warn(`[DB Offline / Network Disconnected on ${String(prop)}.${method}]: Using local in-memory store. Error:`, err?.message || err);
                  // Seamlessly return cached data from in-memory handler when internet / Supabase drops
                  try {
                    return await (handler as any)[method](...args);
                  } catch (fallbackErr) {
                    console.error("[Fallback Handler Error]:", fallbackErr);
                    return method === "findMany" ? [] : null;
                  }
                }
              };
            },
          });
        }
        return handler;
      }

      return {
        findMany: async () => [],
        findFirst: async () => null,
        findUnique: async () => null,
        create: async (d: any) => d?.data ?? {},
        update: async (d: any) => d?.data ?? {},
        delete: async () => ({}),
        deleteMany: async () => ({ count: 0 }),
        updateMany: async () => ({ count: 0 }),
        upsert: async (d: any) => d?.create ?? {},
        count: async () => 0,
      };
    },
  }
) as unknown as PrismaClient;

export default prisma;
