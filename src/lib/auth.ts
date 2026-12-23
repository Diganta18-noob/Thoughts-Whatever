import { runAfterResponse } from "@/lib/runtime";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";

const LEGACY_COOKIE_NAME = "tw_session";
const ACCESS_COOKIE_NAME = "tw_access";
const REFRESH_COOKIE_NAME = "tw_refresh";

const ACCESS_TOKEN_EXPIRY = 15 * 60; // 15 minutes in seconds
const REFRESH_TOKEN_EXPIRY = 30 * 24 * 60 * 60; // 30 days in seconds

function secret(): string {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) {
    throw new Error(
      "AUTH_SECRET is missing or too short. Set it in .env - see .env.example.",
    );
  }
  return value;
}

import { AdminRole } from "@prisma/client";
import { hasPermission, Resource, Action } from "./permissions";

export type AccessTokenPayload = {
  sub: string; // AdminUser id
  email: string;
  role?: AdminRole;
  sid?: string; // Refresh token DB record ID: the session this belongs to
  type: "access";
  exp?: number;
};

export type RefreshTokenPayload = {
  sub: string;
  type: "refresh";
  jti: string; // Refresh token DB record ID
  exp?: number;
};

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export function createAccessToken(userId: string, email: string, role: AdminRole = "ADMIN", sessionId?: string): string {
  const payload: AccessTokenPayload = {
    sub: userId,
    email,
    role,
    ...(sessionId ? { sid: sessionId } : {}),
    type: "access",
  };
  return jwt.sign(payload, secret(), { expiresIn: ACCESS_TOKEN_EXPIRY });
}

export async function createRefreshToken(
  userId: string,
  metadata: { userAgent?: string; ipAddress?: string } = {},
  db: Pick<typeof prisma, "refreshToken"> = prisma,
) {
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY * 1000);
  const randomToken = crypto.randomUUID();

  const dbToken = await db.refreshToken.create({
    data: {
      token: randomToken,
      adminUserId: userId,
      expiresAt,
      userAgent: metadata.userAgent,
      ipAddress: metadata.ipAddress,
    },
  });

  const payload: RefreshTokenPayload = {
    sub: userId,
    type: "refresh",
    jti: dbToken.id,
  };

  const token = jwt.sign(payload, secret(), { expiresIn: REFRESH_TOKEN_EXPIRY });
  return { token, dbToken };
}

export async function issueAuthCookies(
  userId: string,
  email: string,
  metadata: { userAgent?: string; ipAddress?: string; role?: AdminRole } = {},
) {
  let role = metadata.role;
  if (!role) {
    const user = await prisma.adminUser.findUnique({ where: { id: userId }, select: { role: true } });
    role = user?.role || "ADMIN";
  }

  const { token: refreshToken, dbToken } = await createRefreshToken(userId, metadata);
  const accessToken = createAccessToken(userId, email, role, dbToken.id);

  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: ACCESS_TOKEN_EXPIRY,
  });

  cookieStore.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: REFRESH_TOKEN_EXPIRY,
  });

  // Clear legacy cookie if present
  cookieStore.delete(LEGACY_COOKIE_NAME);
}

export async function clearAuthCookies() {
  const cookieStore = await cookies();
  const refreshTokenJwt = cookieStore.get(REFRESH_COOKIE_NAME)?.value;

  if (refreshTokenJwt) {
    try {
      const payload = jwt.verify(refreshTokenJwt, secret()) as RefreshTokenPayload;
      if (payload?.jti) {
        await prisma.refreshToken.update({
          where: { id: payload.jti },
          data: { revoked: true },
        }).catch(() => {});
        invalidateAdminCache(payload.sub);
      }
    } catch {
      /* ignore invalid token cleanup errors */
    }
  }

  cookieStore.delete(ACCESS_COOKIE_NAME);
  cookieStore.delete(REFRESH_COOKIE_NAME);
  cookieStore.delete(LEGACY_COOKIE_NAME);
}

export async function verifyAndRefreshAccessToken(refreshTokenJwt: string) {
  try {
    const payload = jwt.verify(refreshTokenJwt, secret()) as RefreshTokenPayload;
    if (payload.type !== "refresh" || !payload.jti) return null;

    const dbToken = await prisma.refreshToken.findUnique({
      where: { id: payload.jti },
      include: { adminUser: true },
    });

    if (!dbToken || dbToken.expiresAt < new Date()) {
      return null;
    }

    // Security: If an already-revoked token is presented, detect token theft and revoke all user tokens
    if (dbToken.revoked) {
      console.warn(`[SECURITY ALERT] Revoked refresh token reuse attempt for user ${dbToken.adminUserId}`);
      await prisma.refreshToken.updateMany({
        where: { adminUserId: dbToken.adminUserId },
        data: { revoked: true },
      });
      return null;
    }

    const replacement = await prisma.$transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx.refreshToken.updateMany({
        where: { id: dbToken.id, revoked: false, expiresAt: { gt: now } },
        data: { revoked: true, lastUsedAt: now },
      });
      if (claimed.count === 0) return null;
      return createRefreshToken(dbToken.adminUserId, {
        userAgent: dbToken.userAgent ?? undefined,
        ipAddress: dbToken.ipAddress ?? undefined,
      }, tx);
    });
    if (!replacement) return null;
    const newRefreshToken = replacement.token;
    const newAccessToken = createAccessToken(
      dbToken.adminUserId,
      dbToken.adminUser.email,
      dbToken.adminUser.role,
      replacement.dbToken.id,
    );

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      user: dbToken.adminUser,
    };
  } catch {
    return null;
  }
}

/**
 * Who the cookies claim to be. Only the signature is checked here; use
 * `requireAdmin` to decide access, since it also checks the session is live.
 */
export async function readSession(): Promise<{ sub: string; email: string; sid?: string } | null> {
  const cookieStore = await cookies();

  // 1. Try access token
  const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;
  if (accessToken) {
    try {
      const payload = jwt.verify(accessToken, secret()) as AccessTokenPayload;
      if (payload.type === "access" || !payload.type) {
        return { sub: payload.sub, email: payload.email, sid: payload.sid };
      }
    } catch {
      /* token expired or invalid */
    }
  }

  // 2. Fallback to refresh token if access token is expired
  const refreshTokenJwt = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (refreshTokenJwt) {
    try {
      const payload = jwt.verify(refreshTokenJwt, secret()) as RefreshTokenPayload;
      if (payload.type === "refresh" && payload.sub && payload.jti) {
        return { sub: payload.sub, email: "", sid: payload.jti };
      }
    } catch {
      /* refresh token expired or invalid */
    }
  }

  return null;
}

export type AuthenticatedAdmin = {
  id: string;
  email: string;
  nameBn: string | null;
  role: AdminRole;
  status: string;
};

const adminCache = new Map<string, { admin: AuthenticatedAdmin; expiresAt: number }>();

export function invalidateAdminCache(userId?: string) {
  if (userId) {
    for (const [key, entry] of adminCache) {
      if (entry.admin.id === userId) adminCache.delete(key);
    }
  } else {
    adminCache.clear();
  }
}

export async function requireAdmin(): Promise<AuthenticatedAdmin | null> {
  const session = await readSession();
  if (!session) return null;

  const now = Date.now();
  // Kept briefly, so signing out elsewhere can take up to a minute to apply.
  const cacheKey = `${session.sub}:${session.sid ?? ""}`;
  const cached = adminCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.admin;
  }

  try {
    // Tokens without a session were issued before sessions were recorded in
    // them, and expire within 15 minutes.
    if (session.sid) {
      const live = await prisma.refreshToken.findFirst({
        where: { id: session.sid, adminUserId: session.sub, revoked: false, expiresAt: { gt: new Date() } },
        select: { id: true },
      });
      if (!live) return null;
    }

    const admin = await prisma.adminUser.findUnique({
      where: { id: session.sub },
      select: { id: true, email: true, nameBn: true, role: true, status: true, lastActiveAt: true },
    });

    if (admin) {
      if (admin.status === "inactive" || admin.status === "suspended") {
        return null;
      }

      // Update last active in background
      runAfterResponse(
        prisma.adminUser.update({
          where: { id: admin.id },
          data: { lastActiveAt: new Date() },
        }),
      );

      const authAdmin: AuthenticatedAdmin = {
        id: admin.id,
        email: admin.email,
        nameBn: admin.nameBn,
        role: admin.role,
        status: admin.status,
      };

      adminCache.set(cacheKey, { admin: authAdmin, expiresAt: now + 60_000 });
      return authAdmin;
    }

    return null;
  } catch (err) {
    console.error("requireAdmin error:", err);
    return null;
  }
}

export async function requirePermission(resource: Resource, action: Action): Promise<AuthenticatedAdmin | null> {
  const admin = await requireAdmin();
  if (!admin) return null;

  if (!hasPermission(admin.role, resource, action)) {
    return null;
  }

  return admin;
}

export {
  LEGACY_COOKIE_NAME as COOKIE_NAME,
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,
};
