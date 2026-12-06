import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Spreadsheet } from "@/models/Spreadsheet";

function resolveRole(
  sheet: {
    sharing?: {
      access?: string;
      defaultRole?: string;
      collaborators?: { email: string; role: string }[];
    };
  },
  emailParam?: string | null
): "none" | "viewer" | "commenter" | "editor" {
  const sharing = sheet.sharing;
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
    const sheet = await Spreadsheet.findOne({ "sharing.shareToken": token }).lean();

    if (!sheet) {
      return NextResponse.json({ error: "Invalid or revoked link" }, { status: 404 });
    }

    const role = resolveRole(sheet, email);
    if (role === "none") {
      return NextResponse.json(
        { restricted: true, title: sheet.title },
        { status: 403 }
      );
    }

    return NextResponse.json({ sheet, role });
  } catch {
    return NextResponse.json({ error: "Failed to open shared spreadsheet" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    await connectDB();
    const { token } = await context.params;
    const body = await req.json();
    const sheet = await Spreadsheet.findOne({ "sharing.shareToken": token });

    if (!sheet) {
      return NextResponse.json({ error: "Spreadsheet not found" }, { status: 404 });
    }

    const role = resolveRole(sheet, body.email);
    if (role === "none" || role === "viewer") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    if (body.newComment) {
      if (!Array.isArray(sheet.comments)) sheet.comments = [];
      sheet.comments.unshift(body.newComment);
    }

    if (role === "editor") {
      if (body.title !== undefined) sheet.title = body.title;
      if (body.tabs !== undefined) {
        sheet.tabs = body.tabs;
        sheet.markModified("tabs");
      }
      if (body.cells !== undefined) {
        sheet.cells = body.cells;
        sheet.markModified("cells");
      }
    }

    await sheet.save();
    return NextResponse.json({ sheet });
  } catch {
    return NextResponse.json({ error: "Failed to save shared spreadsheet" }, { status: 500 });
  }
}
