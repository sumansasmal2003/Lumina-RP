import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { FormResponse, WorkspaceForm } from "@/models/Form";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const rawForms = await WorkspaceForm.find({ ownerId: user.id })
      .sort({ updatedAt: -1 })
      .lean();

    const formIds = rawForms.map((f) => String(f._id));
    const counts = await FormResponse.aggregate([
      { $match: { formId: { $in: formIds } } },
      { $group: { _id: "$formId", count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    counts.forEach((c: { _id: string; count: number }) =>
      countMap.set(String(c._id), c.count)
    );

    const forms = rawForms.map((f) => ({
      ...f,
      responseCount: countMap.get(String(f._id)) ?? 0,
    }));

    return NextResponse.json({ forms });
  } catch (err) {
    console.error("[GET /api/forms]", err);
    return NextResponse.json({ error: "Failed to load forms" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    const starterQuestions =
      Array.isArray(body.questions) && body.questions.length > 0
        ? body.questions
        : [
            {
              id: `q-${Date.now()}`,
              title: "Untitled Question",
              description: "",
              type: "multiple_choice",
              required: false,
              options: ["Option 1", "Option 2"],
              scaleMin: 1,
              scaleMax: 5,
            },
          ];

    const created = await WorkspaceForm.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: body.title || "Untitled form",
      description: body.description || "",
      themeColor: body.themeColor || "#7C3AED",
      questions: starterQuestions,
      folderId: body.folderId || null,
      trashedAt: null,
      starred: Boolean(body.starred),
    });

    return NextResponse.json(
      { form: { ...created.toObject(), responseCount: 0 } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/forms]", err);
    return NextResponse.json({ error: "Failed to create form" }, { status: 500 });
  }
}
