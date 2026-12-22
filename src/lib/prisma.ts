import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { isWorkers, workersContext } from "@/lib/runtime";

const log: ("warn" | "error")[] =
  process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"];

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function nodeClient(): PrismaClient {
  // Always reuse the same PrismaClient instance across warm serverless/build workers
  globalForPrisma.prisma ??= new PrismaClient({ log });
  return globalForPrisma.prisma;
}

/**
 * Workers forbids sharing a socket between requests, so each request gets its
 * own client, keyed by its execution context and collected along with it.
 */
const requestClients = new WeakMap<object, PrismaClient>();

function requestClient(): PrismaClient {
  const context = workersContext();
  if (!context) throw new Error("Database access outside a Workers request.");

  let client = requestClients.get(context.ctx);
  if (!client) {
    // No fallback to DATABASE_URL: Supabase's certificate is signed by a private
    // CA that Workers rejects, so a direct connection could only be plain text.
    const connectionString = context.env.HYPERDRIVE?.connectionString;
    if (!connectionString) throw new Error("The HYPERDRIVE binding is missing.");
    const adapter = new PrismaPg({
      connectionString,
      // Workers allows six simultaneous outgoing connections per request.
      max: 5,
      maxUses: 1,
    });
    client = new PrismaClient({ adapter, log });
    requestClients.set(context.ctx, client);
  }
  return client;
}

export const prisma: PrismaClient = isWorkers()
  ? new Proxy({} as PrismaClient, {
      get(_target, property) {
        const client = requestClient();
        const value = Reflect.get(client, property, client);
        return typeof value === "function" ? value.bind(client) : value;
      },
    })
  : nodeClient();
