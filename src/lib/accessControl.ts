import { AuthUser } from "@/lib/auth";

export type ResourceAccessRole = "owner" | "editor" | "commenter" | "viewer" | "none";

interface ShareableResource {
  ownerId?: string;
  sharing?: {
    access?: string;
    defaultRole?: string;
    collaborators?: { email: string; role: string }[];
  };
}

export function resolveResourceAccess(
  resource: ShareableResource | null | undefined,
  user: AuthUser
): ResourceAccessRole {
  if (!resource) return "none";
  if (resource.ownerId && String(resource.ownerId) === user.id) return "owner";

  const collab = resource.sharing?.collaborators?.find(
    (c) => c.email.toLowerCase() === user.email.toLowerCase()
  );
  if (collab) {
    return collab.role as "editor" | "commenter" | "viewer";
  }

  return "none";
}
