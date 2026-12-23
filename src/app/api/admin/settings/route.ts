import { NextResponse } from "next/server";
import { requireAdmin, hashPassword, verifyPassword, invalidateAdminCache, issueAuthCookies } from "@/lib/auth";
import { forbidUnless } from "@/lib/admin-api";
import { clientIp } from "@/lib/runtime";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import { z } from "zod";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters long"),
});

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const denied = forbidUnless(admin, "users", "read");
  if (denied) return denied;

  const adminUsers = await prisma.adminUser.findMany({
    select: { id: true, email: true, nameBn: true, lastLoginAt: true, createdAt: true },
  });

  return NextResponse.json({ adminUsers });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { action } = body;

    if (action === "exportData") {
      const denied = forbidUnless(admin, "export", "create");
      if (denied) return denied;

      const [pieces, series, authors, tags, subscribersCount] = await Promise.all([
        prisma.piece.findMany({
          include: {
            authors: { select: { slug: true, nameBn: true } },
            tags: { select: { slug: true, labelBn: true } },
            sources: true,
            timeline: true,
          },
        }),
        prisma.series.findMany(),
        prisma.author.findMany(),
        prisma.tag.findMany(),
        prisma.subscriber.count(),
      ]);

      const backup = {
        exportDate: new Date().toISOString(),
        pieces,
        series,
        authors,
        tags,
        subscribersCount,
      };

      return new NextResponse(JSON.stringify(backup, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="thoughts-whatever-backup-${new Date().toISOString().split("T")[0]}.json"`,
        },
      });
    }

    if (action === "changePassword") {
      const parsed = changePasswordSchema.safeParse({
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
      });

      if (!parsed.success) {
        const errorMsg = parsed.error.issues[0]?.message || "Invalid input";
        return NextResponse.json({ error: errorMsg }, { status: 400 });
      }

      const user = await prisma.adminUser.findUnique({ where: { id: admin.id } });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }

      const valid = await verifyPassword(parsed.data.currentPassword, user.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }

      const newHash = await hashPassword(parsed.data.newPassword);

      // Invalidate password AND revoke all active refresh token sessions
      await prisma.$transaction([
        prisma.adminUser.update({
          where: { id: admin.id },
          data: { passwordHash: newHash },
        }),
        prisma.refreshToken.updateMany({
          where: { adminUserId: admin.id },
          data: { revoked: true },
        }),
      ]);

      invalidateAdminCache(admin.id);

      // Every session was just ended; start a new one so this browser stays in.
      await issueAuthCookies(admin.id, admin.email, {
        role: admin.role,
        userAgent: req.headers.get("user-agent") || undefined,
        ipAddress: clientIp(req.headers),
      });

      return NextResponse.json({ ok: true, message: "Password updated. All other sessions have been signed out." });
    }


    if (action === "addAdmin") {
      const denied = forbidUnless(admin, "users", "create");
      if (denied) return denied;

      const parsed = loginSchema.safeParse({
        email: body.email,
        password: body.newPassword,
      });

      if (!parsed.success) {
        const errorMsg = parsed.error.issues[0]?.message || "Please provide a valid email and password (min 8 chars).";
        return NextResponse.json({ error: errorMsg }, { status: 400 });
      }

      const email = parsed.data.email.trim().toLowerCase();
      const existing = await prisma.adminUser.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "This email address is already registered." }, { status: 400 });
      }

      const passwordHash = await hashPassword(parsed.data.password);
      await prisma.adminUser.create({
        data: {
          email,
          nameBn: typeof body.nameBn === "string" ? body.nameBn.trim() : null,
          role: "ADMIN",
          passwordHash,
        },
      });

      return NextResponse.json({ ok: true, message: "New admin account created successfully." });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Failed in settings API:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

