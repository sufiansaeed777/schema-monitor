import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import {
  isValidEmail,
  isStrongPassword,
  rateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    // Rate limit: 5 registrations per hour per IP
    const ip = getClientIp(req);
    const limit = rateLimit(`register:${ip}`, 5, 3600000);
    if (!limit.allowed) return rateLimitResponse();

    const { name, email, password } = await req.json();

    // Validate email
    if (!email || !isValidEmail(email)) {
      return NextResponse.json({ error: "Valid email is required" }, { status: 400 });
    }

    // Validate password
    if (!password) {
      return NextResponse.json({ error: "Password is required" }, { status: 400 });
    }
    const passwordCheck = isStrongPassword(password);
    if (!passwordCheck.valid) {
      return NextResponse.json({ error: passwordCheck.reason }, { status: 400 });
    }

    // Sanitize name
    const cleanName = name ? String(name).trim().slice(0, 100) : "";

    // Check if user exists
    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }

    // Create user
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name: cleanName,
        email: normalizedEmail,
        password: hashedPassword,
        plan: "free",
      },
    });

    // Auto-create a personal team
    await prisma.team.create({
      data: {
        name: `${cleanName || normalizedEmail}'s Team`,
        members: {
          create: { userId: user.id, role: "owner" },
        },
      },
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
