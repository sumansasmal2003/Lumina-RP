import { AuthUser } from "@/lib/auth";
import { MeetingModel, IMeeting } from "@/models/Meeting";
import { CalendarEventModel } from "@/models/Event";

export type MeetAccessResult =
  | {
      allowed: true;
      isHost: boolean;
      role: "host" | "member" | "guest";
      meeting: IMeeting;
    }
  | {
      allowed: false;
      status: 401 | 403 | 404;
      reason: "not_found" | "auth_required" | "email_not_invited";
      meetingTitle?: string;
      currentEmail?: string;
    };

export async function findOrProvisionMeeting(rawCode: string): Promise<IMeeting | null> {
  const code = rawCode.trim().toLowerCase();
  if (!code) return null;

  let meeting = await MeetingModel.findOne({ code });
  if (meeting) return meeting;

  // Fallback: if this code came from a Calendar event, provision the Meeting doc automatically
  const calEvent = await CalendarEventModel.findOne({
    meetCode: { $regex: `^${code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
  }).lean();

  if (!calEvent) return null;

  meeting = await MeetingModel.create({
    ownerId: calEvent.ownerId || "",
    code,
    title: calEvent.title || "Scheduled Meeting",
    hostName: "Meeting Host",
    status: "live",
    access: (calEvent.guests?.length ?? 0) > 0 ? "protected" : "public",
    allowedEmails: (calEvent.guests ?? []).map((g: string) => g.trim().toLowerCase()),
    scheduledDate: calEvent.date || "",
    scheduledTime: calEvent.startTime || calEvent.time || "",
    messages: [],
  });

  return meeting;
}

export function evaluateMeetAccess(
  meeting: IMeeting | null,
  user: AuthUser | null
): MeetAccessResult {
  if (!meeting) {
    return { allowed: false, status: 404, reason: "not_found" };
  }

  const isHost = Boolean(
    user &&
      ((meeting.ownerId && String(meeting.ownerId) === user.id) ||
        (meeting.ownerEmail && meeting.ownerEmail.toLowerCase() === user.email.toLowerCase()))
  );

  // Public meeting: anyone (including unauthenticated guests) can join
  if ((meeting.access || "public") === "public") {
    return {
      allowed: true,
      isHost,
      role: isHost ? "host" : user ? "member" : "guest",
      meeting,
    };
  }

  // Protected meeting: must be logged in
  if (!user) {
    return {
      allowed: false,
      status: 401,
      reason: "auth_required",
      meetingTitle: meeting.title,
    };
  }

  if (isHost) {
    return { allowed: true, isHost: true, role: "host", meeting };
  }

  const userEmail = user.email.trim().toLowerCase();
  const invitedSet = new Set(
    (meeting.allowedEmails ?? []).map((e) => String(e).trim().toLowerCase())
  );

  if (invitedSet.has(userEmail)) {
    return { allowed: true, isHost: false, role: "member", meeting };
  }

  return {
    allowed: false,
    status: 403,
    reason: "email_not_invited",
    meetingTitle: meeting.title,
    currentEmail: user.email,
  };
}
