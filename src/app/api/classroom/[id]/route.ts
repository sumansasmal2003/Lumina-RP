import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import {
  ClassroomModel,
  ClassroomSubmissionModel,
  ClassworkItemModel,
  generateJoinCode,
} from "@/models/Classroom";

function resolveClassRole(
  cls: { teacherId: string; members: { userId?: string; email: string; role: string }[] },
  user: { id: string; email: string }
): "teacher" | "student" | null {
  const email = user.email.toLowerCase();
  if (String(cls.teacherId) === user.id) return "teacher";
  const match = cls.members.find(
    (m) => m.userId === user.id || m.email.toLowerCase() === email
  );
  if (!match) return null;
  return match.role === "teacher" ? "teacher" : "student";
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const cls = await ClassroomModel.findById(id).lean();
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const role = resolveClassRole(cls, user);
    if (!role) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const [items, submissions] = await Promise.all([
      ClassworkItemModel.find({ classId: id }).sort({ createdAt: -1 }).lean(),
      role === "teacher"
        ? ClassroomSubmissionModel.find({ classId: id }).sort({ updatedAt: -1 }).lean()
        : ClassroomSubmissionModel.find({
            classId: id,
            $or: [{ studentId: user.id }, { studentEmail: user.email.toLowerCase() }],
          }).lean(),
    ]);

    return NextResponse.json({
      classroom: {
        ...cls,
        myRole: role,
        studentCount: cls.members.filter((m) => m.role === "student").length,
        assignmentCount: items.length,
      },
      items,
      submissions,
    });
  } catch (err) {
    console.error("[GET /api/classroom/[id]]", err);
    return NextResponse.json({ error: "Failed to load classroom" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const cls = await ClassroomModel.findById(id);
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    const role = resolveClassRole(cls, user);
    if (!role) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "update_settings");

    // 1. Post Stream Announcement
    if (action === "announce") {
      if (role !== "teacher" && !cls.studentsCanPost) {
        return NextResponse.json(
          { error: "Only teachers can post announcements in this class" },
          { status: 403 }
        );
      }
      const text = String(body.text || "").trim();
      if (!text) return NextResponse.json({ error: "Announcement text required" }, { status: 400 });

      cls.announcements.unshift({
        id: crypto.randomUUID(),
        authorId: user.id,
        authorName: user.name,
        text,
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        comments: [],
        createdAt: new Date().toISOString(),
      });
      await cls.save();
      return NextResponse.json({ classroom: { ...cls.toObject(), myRole: role } });
    }

    // 2. Delete Stream Announcement
    if (action === "delete_announcement") {
      const targetId = String(body.announcementId || "");
      const target = cls.announcements.find((a) => a.id === targetId);
      if (!target) return NextResponse.json({ error: "Not found" }, { status: 404 });
      if (role !== "teacher" && target.authorId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      cls.announcements = cls.announcements.filter((a) => a.id !== targetId);
      await cls.save();
      return NextResponse.json({ classroom: { ...cls.toObject(), myRole: role } });
    }

    // 3. Comment on Announcement
    if (action === "comment_announcement") {
      const targetId = String(body.announcementId || "");
      const text = String(body.text || "").trim();
      const target = cls.announcements.find((a) => a.id === targetId);
      if (!target || !text) {
        return NextResponse.json({ error: "Invalid comment" }, { status: 400 });
      }
      target.comments.push({
        id: crypto.randomUUID(),
        authorId: user.id,
        authorName: user.name,
        text,
        createdAt: new Date().toISOString(),
      });
      cls.markModified("announcements");
      await cls.save();
      return NextResponse.json({ classroom: { ...cls.toObject(), myRole: role } });
    }

    // All actions below are Teacher-only
    if (role !== "teacher") {
      return NextResponse.json({ error: "Teacher permission required" }, { status: 403 });
    }

    // 4. Create Classwork Item (Assignment / Quiz / Material)
    if (action === "create_item") {
      const title = String(body.title || "").trim();
      if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

      const created = await ClassworkItemModel.create({
        classId: id,
        kind: ["assignment", "quiz", "material"].includes(body.kind)
          ? body.kind
          : "assignment",
        title,
        instructions: String(body.instructions || "").trim(),
        topic: String(body.topic || "General").trim() || "General",
        points: body.kind === "material" ? 0 : Math.max(0, Number(body.points ?? 100)),
        dueDate: String(body.dueDate || ""),
        dueTime: String(body.dueTime || "23:59"),
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        createdByName: user.name,
      });

      // Automatically post a Stream notice for the new classwork
      const verb =
        created.kind === "material"
          ? "posted new material"
          : created.kind === "quiz"
          ? "posted a new quiz"
          : "posted a new assignment";
      cls.announcements.unshift({
        id: crypto.randomUUID(),
        authorId: user.id,
        authorName: user.name,
        text: `${user.name} ${verb}: ${created.title}`,
        attachments: created.attachments,
        comments: [],
        createdAt: new Date().toISOString(),
      });
      await cls.save();

      return NextResponse.json({
        item: created.toObject(),
        classroom: { ...cls.toObject(), myRole: role },
      });
    }

    // 5. Delete Classwork Item
    if (action === "delete_item") {
      const itemId = String(body.itemId || "");
      await Promise.all([
        ClassworkItemModel.deleteOne({ _id: itemId, classId: id }),
        ClassroomSubmissionModel.deleteMany({ itemId, classId: id }),
      ]);
      return NextResponse.json({ deletedItemId: itemId });
    }

    // 6. Invite Member by Email
    if (action === "invite_member") {
      const email = String(body.email || "").trim().toLowerCase();
      const memberRole = body.role === "teacher" ? "teacher" : "student";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
      }
      if (!cls.members.some((m) => m.email.toLowerCase() === email)) {
        cls.members.push({
          userId: "",
          name: String(body.name || email.split("@")[0]).trim(),
          email,
          role: memberRole,
          joinedAt: new Date().toISOString(),
        });
        await cls.save();
      }
      return NextResponse.json({
        classroom: {
          ...cls.toObject(),
          myRole: role,
          studentCount: cls.members.filter((m) => m.role === "student").length,
        },
      });
    }

    // 7. Remove Member
    if (action === "remove_member") {
      const email = String(body.email || "").trim().toLowerCase();
      if (email === cls.teacherEmail.toLowerCase()) {
        return NextResponse.json({ error: "Cannot remove class owner" }, { status: 400 });
      }
      cls.members = cls.members.filter((m) => m.email.toLowerCase() !== email);
      await cls.save();
      return NextResponse.json({
        classroom: {
          ...cls.toObject(),
          myRole: role,
          studentCount: cls.members.filter((m) => m.role === "student").length,
        },
      });
    }

    // 8. Regenerate Join Code / Save Meet Code / Update Class Settings
    if (action === "reset_code") {
      let nextCode = generateJoinCode();
      while (await ClassroomModel.exists({ joinCode: nextCode })) {
        nextCode = generateJoinCode();
      }
      cls.joinCode = nextCode;
    } else {
      if (body.name !== undefined) cls.name = String(body.name).trim() || cls.name;
      if (body.section !== undefined) cls.section = String(body.section).trim();
      if (body.subject !== undefined) cls.subject = String(body.subject).trim();
      if (body.room !== undefined) cls.room = String(body.room).trim();
      if (body.themeColor !== undefined) cls.themeColor = String(body.themeColor);
      if (body.meetCode !== undefined) cls.meetCode = String(body.meetCode).trim().toLowerCase();
      if (typeof body.studentsCanPost === "boolean") {
        cls.studentsCanPost = body.studentsCanPost;
      }
    }

    await cls.save();
    return NextResponse.json({
      classroom: {
        ...cls.toObject(),
        myRole: role,
        studentCount: cls.members.filter((m) => m.role === "student").length,
      },
    });
  } catch (err) {
    console.error("[PATCH /api/classroom/[id]]", err);
    return NextResponse.json({ error: "Failed to update classroom" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id } = await context.params;
    const cls = await ClassroomModel.findById(id);
    if (!cls) return NextResponse.json({ error: "Class not found" }, { status: 404 });

    // Teacher deletes the whole class; student unenrolls themselves
    if (String(cls.teacherId) === user.id) {
      await Promise.all([
        ClassroomModel.deleteOne({ _id: id }),
        ClassworkItemModel.deleteMany({ classId: id }),
        ClassroomSubmissionModel.deleteMany({ classId: id }),
      ]);
      return NextResponse.json({ deleted: true });
    }

    cls.members = cls.members.filter(
      (m) => m.userId !== user.id && m.email.toLowerCase() !== user.email.toLowerCase()
    );
    await cls.save();
    return NextResponse.json({ unenrolled: true });
  } catch (err) {
    console.error("[DELETE /api/classroom/[id]]", err);
    return NextResponse.json({ error: "Failed to leave or delete class" }, { status: 500 });
  }
}
