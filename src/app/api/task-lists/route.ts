import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { TaskListModel } from "@/models/TaskList";
import { TaskModel } from "@/models/Task";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    let lists = await TaskListModel.find({ ownerId: user.id })
      .sort({ isDefault: -1, order: 1, createdAt: 1 })
      .lean();

    if (lists.length === 0) {
      const def = await TaskListModel.create({
        ownerId: user.id,
        name: "My Tasks",
        isDefault: true,
        order: 0,
      });
      lists = [def.toObject()];
    }

    return NextResponse.json({ lists });
  } catch {
    return NextResponse.json({ error: "Failed to load task lists" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { name } = await req.json();
    const clean = String(name || "").trim();
    if (!clean) return NextResponse.json({ error: "List name required" }, { status: 400 });

    const count = await TaskListModel.countDocuments({ ownerId: user.id });
    const list = await TaskListModel.create({
      ownerId: user.id,
      name: clean,
      isDefault: false,
      order: count,
    });

    return NextResponse.json({ list }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create task list" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const { id, name } = await req.json();
    if (!id || !String(name || "").trim()) {
      return NextResponse.json({ error: "Missing id or name" }, { status: 400 });
    }

    const list = await TaskListModel.findOneAndUpdate(
      { _id: id, ownerId: user.id },
      { name: String(name).trim() },
      { new: true }
    ).lean();

    if (!list) return NextResponse.json({ error: "List not found" }, { status: 404 });
    return NextResponse.json({ list });
  } catch {
    return NextResponse.json({ error: "Failed to rename task list" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing list ID" }, { status: 400 });

    const target = await TaskListModel.findOne({ _id: id, ownerId: user.id }).lean();
    if (!target) return NextResponse.json({ error: "List not found" }, { status: 404 });
    if (target.isDefault) {
      return NextResponse.json({ error: "Default list cannot be deleted" }, { status: 400 });
    }

    await Promise.all([
      TaskListModel.deleteOne({ _id: id, ownerId: user.id }),
      TaskModel.deleteMany({ listId: id, ownerId: user.id }),
    ]);

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete task list" }, { status: 500 });
  }
}
