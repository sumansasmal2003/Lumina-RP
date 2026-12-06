import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import {
  ClassroomModel,
  ClassroomSubmissionModel,
  ClassworkItemModel,
} from "@/models/Classroom";
import { Spreadsheet } from "@/models/Spreadsheet";

function colLetter(index: number): string {
  let s = "";
  let n = index;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

// Student Turn In / Unsubmit / Save Work
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: classId } = await context.params;
    const cls = await ClassroomModel.findById(classId).lean();
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const body = await req.json().catch(() => ({}));
    const itemId = String(body.itemId || "");
    if (!itemId) return NextResponse.json({ error: "Missing itemId" }, { status: 400 });

    const action = body.action === "unsubmit" ? "unsubmit" : "turn_in";
    const update: Record<string, unknown> = {
      classId,
      itemId,
      studentId: user.id,
      studentName: user.name,
      studentEmail: user.email.toLowerCase(),
      answerText: String(body.answerText ?? ""),
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      status: action === "unsubmit" ? "assigned" : "turned_in",
      turnedInAt: action === "unsubmit" ? null : new Date(),
    };

    const submission = await ClassroomSubmissionModel.findOneAndUpdate(
      { classId, itemId, studentId: user.id },
      { $set: update },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({ submission });
  } catch (err) {
    console.error("[POST /api/classroom/[id]/submissions]", err);
    return NextResponse.json({ error: "Failed to save submission" }, { status: 500 });
  }
}

// Teacher Grade & Return OR Private Comment
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: classId } = await context.params;
    const cls = await ClassroomModel.findById(classId).lean();
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const isTeacher =
      String(cls.teacherId) === user.id ||
      cls.members.some(
        (m) =>
          m.role === "teacher" &&
          (m.userId === user.id || m.email.toLowerCase() === user.email.toLowerCase())
      );

    const body = await req.json().catch(() => ({}));
    const itemId = String(body.itemId || "");
    const targetStudentId = String(body.studentId || user.id);
    const targetStudentEmail = String(body.studentEmail || user.email).toLowerCase();
    const targetStudentName = String(body.studentName || user.name);

    // Private Comment (Student or Teacher)
    if (body.action === "private_comment") {
      const text = String(body.text || "").trim();
      if (!text) return NextResponse.json({ error: "Empty comment" }, { status: 400 });

      const sub = await ClassroomSubmissionModel.findOneAndUpdate(
        { classId, itemId, studentId: targetStudentId },
        {
          $setOnInsert: {
            classId,
            itemId,
            studentId: targetStudentId,
            studentName: targetStudentName,
            studentEmail: targetStudentEmail,
            status: "assigned",
          },
          $push: {
            privateComments: {
              id: crypto.randomUUID(),
              authorId: user.id,
              authorName: user.name,
              text,
              createdAt: new Date().toISOString(),
            },
          },
        },
        { upsert: true, new: true }
      ).lean();

      return NextResponse.json({ submission: sub });
    }

    // Grade & Return (Teacher only)
    if (!isTeacher) {
      return NextResponse.json({ error: "Teacher permission required" }, { status: 403 });
    }

    const gradeNum =
      body.grade === "" || body.grade === null || body.grade === undefined
        ? null
        : Number(body.grade);

    const submission = await ClassroomSubmissionModel.findOneAndUpdate(
      { classId, itemId, studentId: targetStudentId },
      {
        $setOnInsert: {
          classId,
          itemId,
          studentId: targetStudentId,
          studentName: targetStudentName,
          studentEmail: targetStudentEmail,
        },
        $set: {
          grade: Number.isFinite(gradeNum) ? gradeNum : null,
          feedback: String(body.feedback ?? ""),
          status: gradeNum !== null ? "graded" : "returned",
          gradedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({ submission });
  } catch (err) {
    console.error("[PATCH /api/classroom/[id]/submissions]", err);
    return NextResponse.json({ error: "Failed to grade submission" }, { status: 500 });
  }
}

// Export Full Gradebook Matrix to a Worksuite Sheet
export async function PUT(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id: classId } = await context.params;
    const cls = await ClassroomModel.findById(classId).lean();
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    if (String(cls.teacherId) !== user.id) {
      return NextResponse.json({ error: "Only teachers can export gradebooks" }, { status: 403 });
    }

    const [items, submissions] = await Promise.all([
      ClassworkItemModel.find({ classId, kind: { $ne: "material" } })
        .sort({ createdAt: 1 })
        .lean(),
      ClassroomSubmissionModel.find({ classId }).lean(),
    ]);

    const students = cls.members.filter((m) => m.role === "student");
    const cells: Record<string, string> = {};

    const headers = [
      "Student Name",
      "Email",
      ...items.map((it) => `${it.title} (/${it.points})`),
      "Overall %",
    ];
    headers.forEach((h, cIdx) => {
      cells[`${colLetter(cIdx)}1`] = h;
    });

    students.forEach((st, rIdx) => {
      const row = rIdx + 2;
      cells[`A${row}`] = st.name;
      cells[`B${row}`] = st.email;

      let earned = 0;
      let possible = 0;

      items.forEach((it, idx) => {
        const sub = submissions.find(
          (s) =>
            String(s.itemId) === String(it._id) &&
            (s.studentEmail === st.email.toLowerCase() ||
              (st.userId && s.studentId === st.userId))
        );
        const col = colLetter(idx + 2);
        if (sub && sub.grade !== null && sub.grade !== undefined) {
          cells[`${col}${row}`] = String(sub.grade);
          earned += sub.grade;
          possible += it.points || 0;
        } else {
          cells[`${col}${row}`] = sub?.status === "turned_in" ? "Turned in" : "";
        }
      });

      const pctCol = colLetter(items.length + 2);
      cells[`${pctCol}${row}`] =
        possible > 0 ? `${Math.round((earned / possible) * 100)}%` : "—";
    });

    const sheet = await Spreadsheet.create({
      ownerId: user.id,
      ownerName: user.name,
      ownerEmail: user.email,
      title: `${cls.name} — Gradebook`,
      cells,
      tabs: [],
      folderId: null,
      trashedAt: null,
      starred: false,
    });

    return NextResponse.json(
      { sheet: { ...sheet.toObject(), accessRole: "owner" } },
      { status: 201 }
    );
  } catch (err) {
    console.error("[PUT /api/classroom/[id]/submissions]", err);
    return NextResponse.json({ error: "Failed to export gradebook" }, { status: 500 });
  }
}
