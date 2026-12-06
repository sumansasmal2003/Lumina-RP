import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { LandingPage } from "@/components/landing/LandingPage";
import { WorkspaceClient } from "@/components/workspace/WorkspaceClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  if (!user) {
    return <LandingPage />;
  }

  return <WorkspaceClient />;
}
