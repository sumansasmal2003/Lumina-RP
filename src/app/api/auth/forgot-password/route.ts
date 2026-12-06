import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserModel } from "@/models/User";
import { generateSixDigitCode } from "@/lib/auth";
import { sendAuthCodeEmail } from "@/lib/mailer";

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { email } = await req.json();
    const cleanEmail = String(email || "").trim().toLowerCase();

    const user = await UserModel.findOne({ email: cleanEmail });
    if (!user) {
      return NextResponse.json(
        { error: "No Worksuite Account found with that email" },
        { status: 404 }
      );
    }

    const resetCode = generateSixDigitCode();
    user.resetCode = resetCode;
    user.resetExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const mailRes = await sendAuthCodeEmail({
      to: user.email,
      name: user.name,
      code: resetCode,
      purpose: "reset",
    });

    return NextResponse.json({
      sent: true,
      emailSent: mailRes.sent,
      devOtp: process.env.NODE_ENV !== "production" && !mailRes.sent ? resetCode : undefined,
    });
  } catch {
    return NextResponse.json({ error: "Unable to send recovery code" }, { status: 500 });
  }
}
