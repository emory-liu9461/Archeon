"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, HardHat } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

/**
 * Development Manager workflows run outside of Property Management operations
 * and are integrated inside the Service Provider Portal (/provider) for
 * accounts registered under Development Manager (PROJECT_MANAGER).
 */
export default function DevelopmentManagerRedirectPage() {
  const router = useRouter();
  const { user } = useAuth();

  const isDmProvider =
    user?.role === "SERVICE_PROVIDER" && user?.providerCategory === "PROJECT_MANAGER";

  useEffect(() => {
    if (isDmProvider && user?.providerId) {
      router.replace(`/provider?id=${user.providerId}`);
    }
  }, [isDmProvider, user?.providerId, router]);

  if (isDmProvider) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center text-sm text-ink-muted">
        Opening your Development Manager workspace...
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="arch-card rounded-xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-brass-soft text-brass flex items-center justify-center mx-auto">
          <HardHat className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-brass font-semibold">
            Building Development Workflow · Outside Property Management
          </p>
          <h1 className="font-editorial text-3xl text-ink">
            Development Manager Workflow
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            Coordinate a building through its 6 development phases — Pre-Development, Rezoning
            (OPA/ZBA), Site Plan &amp; Building Permits, Construction Financing &amp; GC Tendering,
            Monthly PQS Draws, and Occupancy Handover — completely separate from ongoing Property
            Management lease &amp; operating bill workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/signup?role=provider&category=PROJECT_MANAGER"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            Sign Up as Development Manager
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
          >
            Log In (Demo DM: dm@keystonepm.ca)
          </Link>
        </div>
      </div>
    </div>
  );
}
