import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var freshslotPrisma: PrismaClient | undefined;
}

const prisma = global.freshslotPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.freshslotPrisma = prisma;
}

export default prisma;
