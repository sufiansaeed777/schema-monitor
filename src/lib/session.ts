import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { prisma } from "./db";

export async function getSession() {
  return getServerSession(authOptions);
}

export async function getCurrentTeam() {
  const session = await getSession();
  if (!session?.user?.id) return null;

  const membership = await prisma.teamMember.findFirst({
    where: { userId: session.user.id },
    include: { team: true },
  });

  return membership?.team || null;
}

export async function requireAuth() {
  const session = await getSession();
  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }
  return session.user;
}
