/**
 * Prisma Client Utility
 * Demonstrates singleton pattern for database connection
 */

const { PrismaClient } = require('@prisma/client');

let prisma = null;

/**
 * Get Prisma client instance (singleton pattern)
 * Ensures only one database connection is created
 */
function getPrisma() {
  if (!prisma) {
    prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
    });
  }
  return prisma;
}

/**
 * Disconnect Prisma client (useful for cleanup)
 */
async function disconnectPrisma() {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}

module.exports = {
  getPrisma,
  disconnectPrisma
};

