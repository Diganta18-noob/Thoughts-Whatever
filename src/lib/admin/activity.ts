import { prisma } from "@/lib/prisma";

/** One page of the activity feed. Shared by the API route and the server page. */
export async function getActivityPage({ type, entityType, page = 1, limit = 25 }: { type?: string; entityType?: string; page?: number; limit?: number }) {
  const where: { type?: { startsWith: string }; entityType?: string } = {};
  if (type) where.type = { startsWith: type };
  if (entityType) where.entityType = entityType;
  const take = Math.min(Math.max(limit, 1), 100);
  const skip = (Math.max(page, 1) - 1) * take;

  const [activities, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      include: { adminUser: { select: { id: true, email: true, nameBn: true, role: true } } },
    }),
    prisma.activity.count({ where }),
  ]);

  return { activities, pagination: { total, page: Math.max(page, 1), limit: take, totalPages: Math.ceil(total / take) } };
}
