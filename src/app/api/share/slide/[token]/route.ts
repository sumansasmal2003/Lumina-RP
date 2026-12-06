import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { PresentationModel } from "@/models/Presentation";

function resolveRole(
  deck: {
    sharing?: {
      access?: string;
      defaultRole?: string;
      collaborators?: { email: string; role: string }[];
    };
  },
  emailParam?: string | null
): "none" | "viewer" | "commenter" | "editor" {
  const sharing = deck.sharing;
  if (!sharing) return "none";

  if (emailParam) {
    const invited = sharing.collaborators?.find(
      (c) => c.email.toLowerCase() === emailParam.trim().toLowerCase()
    );
    if (invited) return invited.role as "viewer" | "commenter" | "editor";
  }

  if (sharing.access === "anyone") {
    return (sharing.defaultRole as "viewer" | "commenter" | "editor") || "viewer";
  }

  return "none";
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    await connectDB();
    const { token } = await context.params;
    const email = req.nextUrl.searchParams.get("email");
    const deck = await PresentationModel.findOne({ "sharing.shareToken": token }).lean();

    if (!deck || deck.trashedAt) {
      return NextResponse.json({ error: "Invalid or revoked link" }, { status: 404 });
    }

    const role = resolveRole(deck, email);
    if (role === "none") {
      return NextResponse.json(
        { restricted: true, title: deck.title },
        { status: 403 }
      );
    }

    return NextResponse.json({ deck, role });
  } catch {
    return NextResponse.json({ error: "Failed to load shared deck" }, { status: 500 });
  }
}
