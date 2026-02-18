import bcrypt from "bcryptjs";
import { PrismaClient, RoleName } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const host = process.env.DEFAULT_HOST ?? "wiki.team.ss14.org";
  const basePath = process.env.DEFAULT_BASE_PATH ?? "/";
  const adminEmail = process.env.ADMIN_EMAIL ?? "admin@sunrise.local";
  const adminName = process.env.ADMIN_NAME ?? "Admin";
  const adminPassword = process.env.ADMIN_PASSWORD ?? "ChangeMe_123";

  const site = await prisma.site.upsert({
    where: { host },
    update: { basePath, isCanonical: true },
    create: { host, basePath, isCanonical: true }
  });

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, passwordHash, isActive: true },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      isActive: true,
      roles: {
        create: [
          { role: RoleName.ADMIN },
          { role: RoleName.EDITOR },
          { role: RoleName.VIEWER }
        ]
      }
    },
    include: { roles: true }
  });

  const viewerEmail = process.env.VIEWER_EMAIL ?? "viewer@sunrise.local";
  const viewer = await prisma.user.upsert({
    where: { email: viewerEmail },
    update: { isActive: true },
    create: {
      email: viewerEmail,
      name: "Viewer",
      passwordHash: await bcrypt.hash(process.env.VIEWER_PASSWORD ?? "Viewer_123", 10),
      isActive: true,
      roles: {
        create: [{ role: RoleName.VIEWER }]
      }
    },
    include: { roles: true }
  });

  console.log("Seed complete", {
    site: site.host,
    admin: admin.email,
    adminRoles: admin.roles.map((r) => r.role),
    viewer: viewer.email
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });