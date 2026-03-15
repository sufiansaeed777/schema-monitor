import { prisma } from "./db";
import { getPlanLimits } from "./stripe";

interface PlanCheck {
  allowed: boolean;
  reason?: string;
  limit?: number;
  current?: number;
}

/**
 * Check if a team can add more sites.
 */
export async function canAddSite(userId: string): Promise<PlanCheck> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { allowed: false, reason: "User not found" };

  const limits = getPlanLimits(user.plan);
  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    include: { team: { include: { _count: { select: { sites: true } } } } },
  });

  if (!membership) return { allowed: true }; // No team yet, will create one

  const currentSites = membership.team._count.sites;

  if (currentSites >= limits.sites) {
    return {
      allowed: false,
      reason: `Your ${limits.name} plan allows ${limits.sites} site(s). Upgrade to add more.`,
      limit: limits.sites,
      current: currentSites,
    };
  }

  return { allowed: true };
}

/**
 * Check if a site can add more pages.
 */
export async function canAddPages(
  userId: string,
  siteId: string,
  newPageCount: number
): Promise<PlanCheck> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { allowed: false, reason: "User not found" };

  const limits = getPlanLimits(user.plan);

  // Count total pages across all sites for this user's team
  const membership = await prisma.teamMember.findFirst({
    where: { userId },
    include: {
      team: {
        include: {
          sites: { include: { _count: { select: { pages: true } } } },
        },
      },
    },
  });

  if (!membership) return { allowed: true };

  const totalPages = membership.team.sites.reduce(
    (acc, s) => acc + s._count.pages,
    0
  );

  if (totalPages + newPageCount > limits.pages) {
    return {
      allowed: false,
      reason: `Your ${limits.name} plan allows ${limits.pages} pages total. You have ${totalPages}. Upgrade to add more.`,
      limit: limits.pages,
      current: totalPages,
    };
  }

  return { allowed: true };
}

/**
 * Check if a site's crawl frequency is allowed by the plan.
 */
export async function canUseCrawlFrequency(
  userId: string,
  frequency: string
): Promise<PlanCheck> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { allowed: false, reason: "User not found" };

  const limits = getPlanLimits(user.plan);

  const frequencyRank: Record<string, number> = {
    monthly: 1,
    weekly: 2,
    daily: 3,
  };

  const requestedRank = frequencyRank[frequency] || 1;
  const allowedRank = frequencyRank[limits.crawlFrequency] || 1;

  if (requestedRank > allowedRank) {
    return {
      allowed: false,
      reason: `Your ${limits.name} plan supports ${limits.crawlFrequency} crawls. Upgrade for ${frequency} crawls.`,
    };
  }

  return { allowed: true };
}
