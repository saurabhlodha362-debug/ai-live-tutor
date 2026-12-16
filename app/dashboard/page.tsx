"use client";

import { useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/contexts/AuthContext";
import { UploadZone } from "@/components/UploadZone";
import { RecentTopics } from "@/components/RecentTopics";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const { user } = useAuth();
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <ProtectedRoute>
      <DashboardShell>
        <h1 className="text-2xl font-semibold tracking-tight mb-1">
          Welcome back{user?.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}
        </h1>
        <p className="text-muted text-sm mb-8">
          Upload a topic to start a live tutoring session.
        </p>

        <UploadZone onCreated={() => setRefreshKey((k) => k + 1)} />

        <h2 className="text-sm font-medium text-muted mt-10 mb-3">Recent topics</h2>
        <RecentTopics refreshKey={refreshKey} />
      </DashboardShell>
    </ProtectedRoute>
  );
}
