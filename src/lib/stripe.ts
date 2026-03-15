import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripeInstance() {
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: "2026-02-25.clover",
    });
  }
  return _stripe;
}

// For backward compat
export const stripe = new Proxy({} as Stripe, {
  get(_, prop) {
    return (getStripeInstance() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export const PLANS = {
  free: {
    name: "Free",
    priceId: null,
    sites: 1,
    pages: 50,
    crawlFrequency: "monthly",
    slackAlerts: false,
    teamMembers: 1,
  },
  starter: {
    name: "Starter",
    priceId: process.env.STRIPE_STARTER_PRICE_ID || "",
    sites: 1,
    pages: 500,
    crawlFrequency: "weekly",
    slackAlerts: false,
    teamMembers: 1,
  },
  pro: {
    name: "Pro",
    priceId: process.env.STRIPE_PRO_PRICE_ID || "",
    sites: 5,
    pages: 2000,
    crawlFrequency: "daily",
    slackAlerts: true,
    teamMembers: 3,
  },
  agency: {
    name: "Agency",
    priceId: process.env.STRIPE_AGENCY_PRICE_ID || "",
    sites: 20,
    pages: 10000,
    crawlFrequency: "daily",
    slackAlerts: true,
    teamMembers: 10,
  },
  enterprise: {
    name: "Enterprise",
    priceId: process.env.STRIPE_ENTERPRISE_PRICE_ID || "",
    sites: 50,
    pages: 50000,
    crawlFrequency: "daily",
    slackAlerts: true,
    teamMembers: 50,
  },
} as const;

export type PlanKey = keyof typeof PLANS;

export function getPlanLimits(plan: string) {
  return PLANS[plan as PlanKey] || PLANS.free;
}

export async function createCheckoutSession(
  userId: string,
  email: string,
  planKey: PlanKey
) {
  const plan = PLANS[planKey];
  if (!plan.priceId) throw new Error("Cannot checkout free plan");

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    payment_method_types: ["card"],
    customer_email: email,
    metadata: { userId, plan: planKey },
    line_items: [{ price: plan.priceId, quantity: 1 }],
    success_url: `${process.env.NEXTAUTH_URL}/dashboard?upgraded=true`,
    cancel_url: `${process.env.NEXTAUTH_URL}/dashboard?cancelled=true`,
  });

  return session;
}

export async function createPortalSession(customerId: string) {
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${process.env.NEXTAUTH_URL}/dashboard/settings`,
  });
  return session;
}
