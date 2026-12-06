import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { WorkspaceDocument } from "@/models/Document";

function resolveRole(
  doc: {
    sharing?: {
      access?: string;
      defaultRole?: string;
      collaborators?: { email: string; role: string }[];
    };
  },
  emailParam?: string | null
): "none" | "viewer" | "commenter" | "editor" {
  const sharing = doc.sharing;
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
    const doc = await WorkspaceDocument.findOne({ "sharing.shareToken": token }).lean();

    if (!doc) return NextResponse.json({ error: "Invalid or revoked link" }, { status: 404 });

    const role = resolveRole(doc, email);
    if (role === "none") {
      return NextResponse.json(
        { restricted: true, title: doc.title },
        { status: 403 }
      );
    }

    return NextResponse.json({ doc, role });
  } catch {
    return NextResponse.json({ error: "Failed to open shared document" }, { status: 500 });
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
    const doc = await WorkspaceDocument.findOne({ "sharing.shareToken": token });
    if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const role = resolveRole(doc, body.email);
    if (role === "none" || role === "viewer") {
      return NextResponse.json({ error: "Insufficient permissions" }, { status: 403 });
    }

    if (role === "commenter" && body.newComment) {
      doc.comments.unshift(body.newComment);
    }

    if (role === "editor") {
      if (body.title !== undefined) doc.title = body.title;
      if (body.content !== undefined) doc.content = body.content;
      if (body.contentJson !== undefined) doc.contentJson = body.contentJson;
      if (body.wordCount !== undefined) doc.wordCount = body.wordCount;
      if (body.newComment) doc.comments.unshift(body.newComment);
    }

    await doc.save();
    return NextResponse.json({ doc });
  } catch {
    return NextResponse.json({ error: "Failed to save shared changes" }, { status: 500 });
  }
}
