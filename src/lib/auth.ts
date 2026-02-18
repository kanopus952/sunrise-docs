import bcrypt from "bcryptjs";
import { RoleName } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "sunrise_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

export type SessionPayload = {
  userId: number;
  email: string;
  name: string;
  roles: RoleName[];
};

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is missing");
  }

  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());

    return {
      userId: Number(payload.userId),
      email: String(payload.email),
      name: String(payload.name),
      roles: (payload.roles as RoleName[]) ?? []
    };
  } catch {
    return null;
  }
}

export async function authenticateByEmailPassword(email: string, password: string) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: { roles: true }
  });

  if (!user || !user.isActive) {
    return null;
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    return null;
  }

  const roles = user.roles.map((entry) => entry.role);
  const payload: SessionPayload = {
    userId: user.id,
    email: user.email,
    name: user.name,
    roles
  };

  return {
    user,
    roles,
    token: await signSession(payload)
  };
}

export async function getSessionFromCookies() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (!token) {
    return null;
  }

  return verifySession(token);
}

export async function getCurrentUser() {
  const session = await getSessionFromCookies();
  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { roles: true }
  });

  if (!user || !user.isActive) {
    return null;
  }

  return {
    ...user,
    roleNames: user.roles.map((entry) => entry.role)
  };
}