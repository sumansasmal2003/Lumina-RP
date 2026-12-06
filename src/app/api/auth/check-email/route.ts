import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { email } = await req.json();
    const clean = String(email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
    }

    const user = await UserModel.findOne({ email: clean })
      .select("name email avatarColor emailVerified")
      .lean();

    if (!user) {
      return NextResponse.json(
        { error: "Couldn't find your Worksuite Account" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      exists: true,
      name: user.name,
      email: user.email,
      avatarColor: user.avatarColor || "#2563EB",
    });
  } catch {
    return NextResponse.json({ error: "Unable to verify email right now" }, { status: 500 });
  }
}
