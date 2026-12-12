"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { CommissionForm } from "@/components/commission-form";
import { JobQueue } from "@/components/job-queue";
import type { ListingVideoJob } from "@/lib/types";

type StudioProps = {
  passcodeRequired: boolean;
};

export function Studio({ passcodeRequired }: StudioProps) {
  const router = useRouter();
  const [jobs, setJobs] = useState<ListingVideoJob[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [locking, setLocking] = useState(false);
  const requestId = useRef(0);

  const load = useCallback(async (mode: "silent" | "manual") => {
    const id = ++requestId.current;
    if (mode === "manual") setRefreshing(true);
    try {
      const response = await fetch("/api/jobs", { cache: "no-store" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      const body = (await response.json().catch(() => null)) as {
        jobs?: ListingVideoJob[];
        error?: string;
      } | null;
      if (id !== requestId.current) return;
      if (!response.ok || !body?.jobs) {
        setError(body?.error ?? "The studio could not read the queue.");
        return;
      }
      setJobs(body.jobs);
      setError(null);
    } catch {
      if (id !== requestId.current) return;
      setError("The studio could not be reached. Try again.");
    } finally {
      if (id === requestId.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void load("silent");
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [load]);

  const watching =
    jobs?.some((job) => job.status === "queued" || job.status === "processing") ??
    false;

  useEffect(() => {
    if (!watching) return;
    const interval = window.setInterval(() => {
      void load("silent");
    }, 10_000);
    return () => window.clearInterval(interval);
  }, [watching, load]);

  function onJobUpdated(updated: ListingVideoJob) {
    setJobs((current) =>
      (current ?? []).map((job) => (job.id === updated.id ? updated : job)),
    );
  }

  function onQueued(created: ListingVideoJob[], nextNotice: string | null) {
    setNotice(nextNotice);
    setJobs((current) => {
      const byId = new Map((current ?? []).map((job) => [job.id, job]));
      for (const job of created) byId.set(job.id, job);
      return [...byId.values()].sort((a, b) => {
        const byTime = b.created_at.localeCompare(a.created_at);
        return byTime === 0 ? b.id.localeCompare(a.id) : byTime;
      });
    });
    void load("silent");
  }

  async function lockStudio() {
    setLocking(true);
    try {
      await fetch("/api/auth", { method: "DELETE" });
      router.refresh();
    } finally {
      setLocking(false);
    }
  }

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.15fr)] lg:gap-8">
      <div className="space-y-4">
        {passcodeRequired ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void lockStudio()}
              disabled={locking}
              className="min-h-10 border border-coral/30 px-3 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-fog hover:border-coral hover:text-coral disabled:opacity-60"
            >
              {locking ? "Locking…" : "Lock studio"}
            </button>
          </div>
        ) : null}
        <CommissionForm onQueued={onQueued} />
      </div>
      <JobQueue
        jobs={jobs}
        error={error}
        notice={notice}
        refreshing={refreshing}
        watching={watching}
        onRefresh={() => void load("manual")}
        onJobUpdated={onJobUpdated}
      />
    </div>
  );
}
