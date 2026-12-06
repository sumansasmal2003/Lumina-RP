import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import {
  ClassroomModel,
  ClassworkItemModel,
  generateJoinCode,
} from "@/models/Classroom";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const email = user.email.toLowerCase();

    const rawClasses = await ClassroomModel.find({
      $or: [
        { teacherId: user.id },
        { "members.userId": user.id },
        { "members.email": email },
      ],
    })
      .sort({ updatedAt: -1 })
      .lean();

    const classIds = rawClasses.map((c) => String(c._id));
    const itemCounts = await ClassworkItemModel.aggregate([
      { $match: { classId: { $in: classIds } } },
      { $group: { _id: "$classId", count: { $sum: 1 } } },
    ]);
    const itemCountMap = new Map<string, number>();
    itemCounts.forEach((row: { _id: string; count: number }) =>
      itemCountMap.set(String(row._id), row.count)
    );

    const classes = rawClasses.map((c) => {
      const isTeacher =
        String(c.teacherId) === user.id ||
        c.members?.some(
          (m) =>
            m.role === "teacher" &&
            (m.userId === user.id || m.email.toLowerCase() === email)
        );
      return {
        ...c,
        myRole: isTeacher ? "teacher" : "student",
        studentCount: (c.members ?? []).filter((m) => m.role === "student").length,
        assignmentCount: itemCountMap.get(String(c._id)) ?? 0,
      };
    });

    return NextResponse.json({ classes });
  } catch (err) {
    console.error("[GET /api/classroom]", err);
    return NextResponse.json({ error: "Failed to load classes" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    // Join an existing class by 7-character code
    if (body.action === "join") {
      const code = String(body.joinCode || "").trim().toLowerCase();
      if (!code) {
        return NextResponse.json({ error: "Enter a class code" }, { status: 400 });
      }

      const cls = await ClassroomModel.findOne({ joinCode: code });
      if (!cls) {
        return NextResponse.json(
          { error: "Class code not found. Check with your teacher." },
          { status: 404 }
        );
      }

      const email = user.email.toLowerCase();
      const isTeacher = String(cls.teacherId) === user.id;
      const existingMember = cls.members.find(
        (m) => m.userId === user.id || m.email.toLowerCase() === email
      );

      if (!isTeacher && !existingMember) {
        cls.members.push({
          userId: user.id,
          name: user.name,
          email,
          role: "student",
          joinedAt: new Date().toISOString(),
        });
        await cls.save();
      } else if (existingMember && !existingMember.userId) {
        existingMember.userId = user.id;
        existingMember.name = user.name;
        await cls.save();
      }

      const assignmentCount = await ClassworkItemModel.countDocuments({
        classId: String(cls._id),
      });

      return NextResponse.json({
        classroom: {
          ...cls.toObject(),
          myRole: isTeacher ? "teacher" : "student",
          studentCount: cls.members.filter((m) => m.role === "student").length,
          assignmentCount,
        },
      });
    }

    // Create a new class as Teacher
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Class name is required" }, { status: 400 });
    }

    let joinCode = generateJoinCode();
    while (await ClassroomModel.exists({ joinCode })) {
      joinCode = generateJoinCode();
    }

    const created = await ClassroomModel.create({
      teacherId: user.id,
      teacherName: user.name,
      teacherEmail: user.email.toLowerCase(),
      name,
      section: String(body.section || "").trim(),
      subject: String(body.subject || "").trim(),
      room: String(body.room || "").trim(),
      themeColor: body.themeColor || "#2563EB",
      joinCode,
      studentsCanPost: body.studentsCanPost !== false,
      members: [
        {
          userId: user.id,
          name: user.name,
          email: user.email.toLowerCase(),
          role: "teacher",
          joinedAt: new Date().toISOString(),
        },
      ],
      announcements: [],
    });

    return NextResponse.json(
      {
        classroom: {
          ...created.toObject(),
          myRole: "teacher",
          studentCount: 0,
          assignmentCount: 0,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/classroom]", err);
    return NextResponse.json({ error: "Failed to process class request" }, { status: 500 });
  }
}
