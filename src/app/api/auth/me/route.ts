import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import {
  attachSessionCookie,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ user: null }, { status: 401 });
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json({ user: null }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();
    const user = await UserModel.findById(sessionUser.id);
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    if (body.name && String(body.name).trim().length >= 2) {
      user.name = String(body.name).trim();
    }
    if (body.avatarColor) {
      user.avatarColor = String(body.avatarColor);
    }
    if (body.newPassword) {
      const ok = await verifyPassword(String(body.currentPassword || ""), user.passwordHash);
      if (!ok) {
        return NextResponse.json({ error: "Current password is incorrect" }, { status: 400 });
      }
      if (String(body.newPassword).length < 8) {
        return NextResponse.json(
          { error: "New password must be at least 8 characters" },
          { status: 400 }
        );
      }
      user.passwordHash = await hashPassword(String(body.newPassword));
    }

    await user.save();

    const res = NextResponse.json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        emailVerified: user.emailVerified,
      },
    });

    return attachSessionCookie(res, {
      userId: String(user._id),
      email: user.email,
      name: user.name,
    });
  } catch {
    return NextResponse.json({ error: "Failed to update account" }, { status: 500 });
  }
}
