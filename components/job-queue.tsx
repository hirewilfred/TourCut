"use client";

import { useState } from "react";
import { JobCard } from "@/components/job-card";
import type { ListingVideoJob, QueueFilter } from "@/lib/types";

const TABS: { id: QueueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ready", label: "Ready" },
  { id: "active", label: "In Progress" },
  { id: "failed", label: "Failed" },
];

function matches(job: ListingVideoJob, filter: QueueFilter): boolean {
  if (filter === "all") return true;
  if (filter === "ready") return job.status === "ready";
  if (filter === "failed") return job.status === "failed";
  return job.status === "queued" || job.status === "processing";
}

type JobQueueProps = {
  jobs: ListingVideoJob[] | null;
  error: string | null;
  notice: string | null;
  refreshing: boolean;
  watching: boolean;
  onRefresh: () => void;
  onJobUpdated: (job: ListingVideoJob) => void;
};

export function JobQueue({
  jobs,
  error,
  notice,
  refreshing,
  watching,
  onRefresh,
  onJobUpdated,
}: JobQueueProps) {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const visible = (jobs ?? []).filter((job) => matches(job, filter));

  return (
    <section aria-label="Live studio queue" className="border border-coral/25 bg-navy/70 p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-baseline gap-4">
            <p className="font-display text-2xl font-bold text-coral">02</p>
            <p className="label-kicker">Queue</p>
          </div>
          <h2 className="mt-2 font-display font-bold text-4xl leading-none text-white">
            Live studio queue
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-[0.68rem] uppercase tracking-[0.16em] text-fog">
            {watching ? (
              <span className="inline-flex items-center gap-2 text-coral">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral/70 motion-reduce:hidden" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
                </span>
                Live
              </span>
            ) : (
              "Idle"
            )}
          </p>
          <button
            type="button"
            onClick={onRefresh}
            aria-busy={refreshing}
            className="inline-flex min-h-11 items-center gap-2 border border-coral/40 px-3 text-xs font-semibold uppercase tracking-[0.16em] text-coral hover:border-coral hover:bg-coral/10"
          >
            <RefreshIcon spinning={refreshing} />
            Refresh
          </button>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Filter the queue"
        className="mt-6 flex gap-2 overflow-x-auto pb-1"
      >
        {TABS.map((tab) => {
          const count =
            jobs?.filter((job) => matches(job, tab.id)).length ?? 0;
          const selected = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(tab.id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-2 border px-3 text-xs font-semibold uppercase tracking-[0.14em] ${
                selected
                  ? "border-coral bg-coral text-navy-deep"
                  : "border-coral/25 text-mist/80 hover:border-coral/60"
              }`}
            >
              {tab.label}
              <span className={selected ? "text-navy-deep/70" : "text-fog"}>{count}</span>
            </button>
          );
        })}
      </div>

      {notice ? (
        <p role="status" className="mt-5 border border-coral/30 bg-coral/10 px-3 py-3 text-sm leading-6 text-mist">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-5 border border-danger/40 bg-danger/10 px-3 py-3 text-sm text-mist">
          {error}
        </p>
      ) : null}

      <div className="mt-5 space-y-4">
        {jobs === null ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : visible.length === 0 ? (
          <EmptyState filter={filter} hasJobs={jobs.length > 0} />
        ) : (
          visible.map((job) => (
            <JobCard key={job.id} job={job} onJobUpdated={onJobUpdated} />
          ))
        )}
      </div>
    </section>
  );
}

function EmptyState({
  filter,
  hasJobs,
}: {
  filter: QueueFilter;
  hasJobs: boolean;
}) {
  const copy = !hasJobs
    ? {
        title: "The bay is clear.",
        body: "Commission an Airbnb listing and the reel will land here — queued, in progress, then ready to play.",
      }
    : filter === "ready"
      ? { title: "No finished reels yet.", body: "Ready films will collect under this tab." }
      : filter === "active"
        ? { title: "Nothing is rendering right now.", body: "Queued and in-progress films show up here." }
        : filter === "failed"
          ? { title: "No failed films.", body: "A failed render will keep its error on this tab." }
          : { title: "The bay is clear.", body: "New commissions appear at the top of the queue." };

  return (
    <div className="border border-dashed border-coral/30 px-4 py-10 text-center">
      <p className="font-display font-bold text-3xl text-white">{copy.title}</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-fog">{copy.body}</p>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="animate-pulse border border-coral/15 bg-navy-deep/40 p-5 motion-reduce:animate-none">
      <div className="h-3 w-20 bg-navy-line" />
      <div className="mt-4 h-8 w-2/3 bg-navy-line" />
      <div className="mt-3 h-3 w-1/3 bg-navy-line/80" />
      <div className="mt-5 aspect-video bg-navy-line/70" />
    </div>
  );
}

function RefreshIcon({ spinning }: { spinning: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`h-3.5 w-3.5 ${spinning ? "animate-spin" : ""}`}
    >
      <path
        d="M20 12a8 8 0 1 1-2.2-5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M20 4.5V10h-5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}
