import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/session";
import { createCheckoutSession, PlanKey } from "@/lib/stripe";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { plan } = await req.json();

    if (!["starter", "pro", "agency", "enterprise"].includes(plan)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    const session = await createCheckoutSession(
      user.id,
      user.email!,
      plan as PlanKey
    );

    return NextResponse.json({ url: session.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
