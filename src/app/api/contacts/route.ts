import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { getCurrentUser } from "@/lib/auth";
import { ContactModel } from "@/models/Contact";

const AVATAR_PALETTE = [
  "#2563EB",
  "#0284C7",
  "#059669",
  "#4F46E5",
  "#7C3AED",
  "#D97706",
  "#DC2626",
  "#334155",
];

function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    const activeOnly = req.nextUrl.searchParams.get("activeOnly") === "1";

    const filter: Record<string, unknown> = { ownerId: user.id };
    if (activeOnly) {
      filter.trashedAt = null;
    }

    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
        { company: regex },
        { phone: regex },
        { labels: regex },
      ];
    }

    const contacts = await ContactModel.find(filter)
      .sort({ starred: -1, firstName: 1, lastName: 1 })
      .lean();

    return NextResponse.json({ contacts });
  } catch (err) {
    console.error("[GET /api/contacts]", err);
    return NextResponse.json({ error: "Failed to load contacts" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await connectDB();
    const body = await req.json().catch(() => ({}));

    // Bulk CSV Import
    if (Array.isArray(body.contacts)) {
      const docsToInsert = body.contacts
        .slice(0, 300)
        .map((c: Record<string, unknown>) => {
          const firstName = String(c.firstName || "").trim();
          const email = String(c.email || "").trim().toLowerCase();
          if (!firstName && !email) return null;
          const safeFirst = firstName || email.split("@")[0] || "Contact";
          return {
            ownerId: user.id,
            firstName: safeFirst,
            lastName: String(c.lastName || "").trim(),
            email,
            phone: String(c.phone || "").trim(),
            company: String(c.company || "").trim(),
            jobTitle: String(c.jobTitle || "").trim(),
            location: String(c.location || "").trim(),
            website: String(c.website || "").trim(),
            birthday: String(c.birthday || "").trim(),
            notes: String(c.notes || ""),
            avatarColor: String(c.avatarColor || pickAvatarColor(safeFirst + email)),
            labels: Array.isArray(c.labels)
              ? Array.from(
                  new Set(c.labels.map((l) => String(l).trim()).filter(Boolean))
                )
              : ["Imported"],
            starred: false,
            trashedAt: null,
          };
        })
        .filter(Boolean);

      if (docsToInsert.length === 0) {
        return NextResponse.json(
          { error: "No valid contacts found to import" },
          { status: 400 }
        );
      }

      const inserted = await ContactModel.insertMany(docsToInsert);
      return NextResponse.json(
        { contacts: inserted.map((d) => d.toObject()), importedCount: inserted.length },
        { status: 201 }
      );
    }

    // Single Contact Creation
    const firstName = String(body.firstName || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    if (!firstName && !email) {
      return NextResponse.json(
        { error: "First name or email is required" },
        { status: 400 }
      );
    }

    const safeFirst = firstName || email.split("@")[0];
    const labels = Array.isArray(body.labels)
      ? Array.from(
          new Set(body.labels.map((l: string) => String(l).trim()).filter(Boolean))
        )
      : [];

    const created = await ContactModel.create({
      ownerId: user.id,
      firstName: safeFirst,
      lastName: String(body.lastName || "").trim(),
      email,
      phone: String(body.phone || "").trim(),
      company: String(body.company || "").trim(),
      jobTitle: String(body.jobTitle || "").trim(),
      location: String(body.location || "").trim(),
      website: String(body.website || "").trim(),
      birthday: String(body.birthday || "").trim(),
      notes: String(body.notes || ""),
      avatarColor: String(body.avatarColor || pickAvatarColor(safeFirst + email)),
      labels,
      starred: Boolean(body.starred),
      trashedAt: null,
    });

    return NextResponse.json({ contact: created.toObject() }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/contacts]", err);
    return NextResponse.json({ error: "Failed to create contact" }, { status: 500 });
  }
}
