"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

/**
 * Property Manager workflows are integrated directly inside the unified
 * Service Provider Portal (/provider) and are exclusively available to
 * Service Providers registered under the Property Manager discipline.
 */
export default function PropertyManagerRedirectPage() {
  const router = useRouter();
  const { user } = useAuth();

  const isPmProvider =
    user?.role === "SERVICE_PROVIDER" && user?.providerCategory === "PROPERTY_MANAGER";

  useEffect(() => {
    if (isPmProvider && user?.providerId) {
      router.replace(`/provider?id=${user.providerId}`);
    }
  }, [isPmProvider, user?.providerId, router]);

  if (isPmProvider) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center text-sm text-ink-muted">
        Opening your Service Provider workspace...
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-16">
      <div className="arch-card rounded-xl p-8 text-center space-y-5">
        <div className="w-12 h-12 rounded-full bg-pine-soft text-pine flex items-center justify-center mx-auto">
          <Lock className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-[0.16em] text-pine font-medium">
            Service Provider Role Required
          </p>
          <h1 className="font-editorial text-3xl text-ink">
            Property Manager Workflow
          </h1>
          <p className="text-sm text-ink-secondary leading-relaxed">
            The Property Manager workflow (viewing all related parties and uploading leases &amp; operating bills on behalf of owners) runs inside the Service Provider Portal and is only available to accounts signed up as a{" "}
            <strong>Service Provider → Property Manager</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/signup?role=provider&category=PROPERTY_MANAGER"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-semibold bg-pine text-white hover:bg-pine-hover"
          >
            Sign Up as Property Manager (Service Provider)
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md text-xs font-medium bg-surface border border-hairline text-ink hover:border-border-strong"
          >
            Log In
          </Link>
        </div>
      </div>
    </div>
  );
}
