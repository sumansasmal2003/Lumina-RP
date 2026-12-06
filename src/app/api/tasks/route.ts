import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { TaskModel } from "@/models/Task";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const tasks = await TaskModel.find({ ownerId: user.id })
      .sort({ order: 1, createdAt: -1 })
      .lean();

    return NextResponse.json({ tasks });
  } catch {
    return NextResponse.json({ error: "Failed to fetch tasks" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();

    const task = await TaskModel.create({
      ownerId: user.id,
      listId: body.listId || "",
      title: String(body.title || "").trim(),
      details: body.details || "",
      priority: body.priority || "Medium",
      completed: Boolean(body.completed),
      starred: Boolean(body.starred),
      dueDate: body.dueDate ?? "",
      dueTime: body.dueTime || "",
      deadline: body.deadline || "",
      recurrence: body.recurrence || "none",
      subtasks: Array.isArray(body.subtasks) ? body.subtasks : [],
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      order: Number(body.order ?? 0),
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create task" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) return NextResponse.json({ error: "Missing task ID" }, { status: 400 });

    if (updates.completed === true && !updates.completedAt) {
      updates.completedAt = new Date().toISOString();
    } else if (updates.completed === false) {
      updates.completedAt = "";
    }

    const task = await TaskModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      updates,
      { new: true }
    ).lean();

    if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });
    return NextResponse.json({ task });
  } catch {
    return NextResponse.json({ error: "Failed to update task" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const id = req.nextUrl.searchParams.get("id");
    const listId = req.nextUrl.searchParams.get("listId");
    const completedOnly = req.nextUrl.searchParams.get("completedOnly") === "true";

    if (completedOnly && listId !== null) {
      const filter =
        listId === "default"
          ? {
              ownerId: user.id,
              completed: true,
              $or: [{ listId: "" }, { listId: { $exists: false } }],
            }
          : { ownerId: user.id, completed: true, listId };
      await TaskModel.deleteMany(filter);
      return NextResponse.json({ cleared: true });
    }

    if (!id) return NextResponse.json({ error: "Missing task ID" }, { status: 400 });
    await TaskModel.findOneAndDelete({ _id: id, ownerId: user.id });
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete task" }, { status: 500 });
  }
}
