import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import { attachSessionCookie, hashPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { email, code, newPassword } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();

    if (String(newPassword || "").length < 8) {
      return NextResponse.json(
        { error: "Use 8 characters or more for your new password" },
        { status: 400 }
      );
    }

    const user = await UserModel.findOne({ email: cleanEmail });
    if (!user || !user.resetCode || user.resetCode !== cleanCode) {
      return NextResponse.json({ error: "Invalid recovery code" }, { status: 400 });
    }
    if (user.resetExpiresAt && user.resetExpiresAt.getTime() < Date.now()) {
      return NextResponse.json({ error: "Recovery code expired" }, { status: 400 });
    }

    user.passwordHash = await hashPassword(String(newPassword));
    user.emailVerified = true;
    user.resetCode = "";
    user.resetExpiresAt = undefined;
    await user.save();

    const res = NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
      },
    });

    return attachSessionCookie(res, {
      userId: String(user._id),
      email: user.email,
      name: user.name,
    });
  } catch {
    return NextResponse.json({ error: "Password reset failed" }, { status: 500 });
  }
}
