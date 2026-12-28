import { Suspense } from "react";
import { UserSettingsClient } from "@/components/UserSettingsClient";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-sm text-ink-muted">
          Loading User Settings...
        </div>
      }
    >
      <UserSettingsClient />
    </Suspense>
  );
}
