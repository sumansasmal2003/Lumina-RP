import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { FormResponse, WorkspaceForm } from "@/models/Form";
import { getCurrentUser } from "@/lib/auth";

const NON_INPUT_BLOCK_TYPES = new Set([
  "title_desc",
  "image_block",
  "video_block",
  "section_break",
]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    await connectDB();
    const { token } = await context.params;
    const [form, user] = await Promise.all([
      WorkspaceForm.findOne({ publicToken: token, trashedAt: null }).lean(),
      getCurrentUser(),
    ]);

    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    const isPreview = req.nextUrl.searchParams.get("preview") === "1";
    const isOwner = Boolean(user && String(form.ownerId) === user.id);

    if (form.published === false && !(isPreview && isOwner)) {
      return NextResponse.json(
        {
          error: "This form has not been published yet.",
          unpublished: true,
          title: form.title,
        },
        { status: 403 }
      );
    }

    if (form.settings?.requireLogin && !user) {
      return NextResponse.json(
        {
          error: "Sign in required to fill out this form",
          authRequired: true,
          title: form.title,
          themeColor: form.theme?.color || form.themeColor,
        },
        { status: 401 }
      );
    }

    let alreadySubmitted = false;
    if (form.settings?.limitOneResponse && user?.email) {
      const exists = await FormResponse.exists({
        formId: String(form._id),
        respondentEmail: user.email.toLowerCase(),
      });
      alreadySubmitted = Boolean(exists);
    }

    return NextResponse.json({
      form: {
        _id: form._id,
        title: form.title,
        description: form.description,
        themeColor: form.theme?.color || form.themeColor,
        theme: form.theme,
        questions: form.questions,
        settings: form.settings,
      },
      currentUser: user ? { name: user.name, email: user.email } : null,
      alreadySubmitted,
    });
  } catch (err) {
    console.error("[GET /api/public/forms/[token]]", err);
    return NextResponse.json({ error: "Failed to load form" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    await connectDB();
    const { token } = await context.params;
    const [form, user] = await Promise.all([
      WorkspaceForm.findOne({ publicToken: token, trashedAt: null }).lean(),
      getCurrentUser(),
    ]);

    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 });
    }

    const isOwner = Boolean(user && String(form.ownerId) === user.id);
    if (form.published === false && !isOwner) {
      return NextResponse.json(
        { error: "This form has not been published yet." },
        { status: 403 }
      );
    }

    if (!form.settings?.acceptingResponses) {
      return NextResponse.json(
        { error: "This form is no longer accepting responses." },
        { status: 403 }
      );
    }

    if (form.settings?.requireLogin && !user) {
      return NextResponse.json(
        { error: "Please sign in to submit this form." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawEmail = String(user?.email || body.email || "").trim().toLowerCase();

    if (
      (form.settings?.collectEmail || form.settings?.limitOneResponse) &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
    ) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (form.settings?.limitOneResponse && rawEmail) {
      const existing = await FormResponse.exists({
        formId: String(form._id),
        respondentEmail: rawEmail,
      });
      if (existing) {
        return NextResponse.json(
          { error: "You have already submitted a response to this form." },
          { status: 409 }
        );
      }
    }

    const answers: Record<string, string | string[]> = body.answers || {};
    for (const q of form.questions) {
      if (!q.required || NON_INPUT_BLOCK_TYPES.has(q.type)) continue;
      const val = answers[q.id];
      const isEmpty = Array.isArray(val)
        ? val.length === 0
        : String(val ?? "").trim() === "";
      if (isEmpty) {
        return NextResponse.json(
          { error: `Please answer required question: "${q.title}"` },
          { status: 400 }
        );
      }
    }

    const created = await FormResponse.create({
      formId: String(form._id),
      respondentEmail: rawEmail,
      respondentName: user?.name || "",
      answers,
      submittedAt: new Date(),
    });

    return NextResponse.json(
      {
        submitted: true,
        responseId: created._id,
        confirmationMessage:
          form.settings?.confirmationMessage || "Your response has been recorded.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/public/forms/[token]]", err);
    return NextResponse.json({ error: "Submission failed" }, { status: 500 });
  }
}
