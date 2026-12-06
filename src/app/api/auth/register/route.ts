import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import { AVATAR_COLORS, generateSixDigitCode, hashPassword } from "@/lib/auth";
import { sendAuthCodeEmail } from "@/lib/mailer";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { name, email, password } = await req.json();

    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");

    if (cleanName.length < 2) {
      return NextResponse.json({ error: "Enter your full name" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }
    if (cleanPass.length < 8) {
      return NextResponse.json(
        { error: "Use 8 characters or more for your password" },
        { status: 400 }
      );
    }

    const existing = await UserModel.findOne({ email: cleanEmail });
    if (existing && existing.emailVerified) {
      return NextResponse.json(
        { error: "That email is already registered. Try signing in instead." },
        { status: 409 }
      );
    }

    const otpCode = generateSixDigitCode();
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const passwordHash = await hashPassword(cleanPass);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    if (existing) {
      existing.name = cleanName;
      existing.passwordHash = passwordHash;
      existing.otpCode = otpCode;
      existing.otpExpiresAt = otpExpiresAt;
      await existing.save();
    } else {
      await UserModel.create({
        name: cleanName,
        email: cleanEmail,
        passwordHash,
        avatarColor,
        emailVerified: false,
        otpCode,
        otpExpiresAt,
      });
    }

    const mailRes = await sendAuthCodeEmail({
      to: cleanEmail,
      name: cleanName,
      code: otpCode,
      purpose: "verify",
    });

    return NextResponse.json(
      {
        pendingVerification: true,
        email: cleanEmail,
        emailSent: mailRes.sent,
        devOtp: process.env.NODE_ENV !== "production" && !mailRes.sent ? otpCode : undefined,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Registration failed" }, { status: 500 });
  }
}
