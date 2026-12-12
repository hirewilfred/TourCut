import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { PreviewVideo } from "@/components/preview-video";
import { jobHeading, safeHttpUrl } from "@/lib/format";
import { getReadyJobBySlug } from "@/lib/jobs";

const CALLOUT =
  "Custom 1080p walkthrough film created by TourCut for this listing. Reply to our message to license the full unwatermarked 1080p master file.";

export default function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={<PreviewFallback />}>
      <PreviewFilm params={params} />
    </Suspense>
  );
}

async function PreviewFilm({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const result = await getReadyJobBySlug(slug);
  if (!result.ok) {
    return (
      <p
        role="alert"
        className="border border-danger/40 bg-danger/10 px-4 py-4 text-sm leading-6 text-mist"
      >
        This preview cannot be loaded right now.
      </p>
    );
  }
  if (!result.job) notFound();

  const job = result.job;
  const heading = jobHeading(job);
  const videoUrl = safeHttpUrl(job.video_url);
  const poster = safeHttpUrl(job.thumbnail_url);
  const location = job.location?.trim() || "Location pending";
  const offer = job.offer_price.trim();

  return (
    <article>
      <p className="label-kicker">Listing film</p>
      <h1 className="mt-3 font-display font-bold text-4xl leading-[1.05] text-white sm:text-6xl">
        {heading.title}
      </h1>
      <p className="mt-3 text-base text-mist/85 sm:text-lg">{location}</p>

      <div className="mt-8 border border-coral/40 bg-black p-1">
        {videoUrl ? (
          <PreviewVideo
            src={videoUrl}
            poster={poster}
            label={`${heading.title} preview`}
          />
        ) : (
          <p className="flex aspect-video items-center justify-center px-6 text-center text-sm leading-6 text-mist/80">
            This preview film is not attached yet.
          </p>
        )}
      </div>

      <aside className="mt-6 border border-coral/30 bg-navy/80 px-5 py-5 sm:px-6">
        {offer ? <p className="label-kicker">{offer}</p> : null}
        <p className={`text-base leading-7 text-mist ${offer ? "mt-3" : ""}`}>
          {CALLOUT}
        </p>
      </aside>
    </article>
  );
}

function PreviewFallback() {
  return (
    <div className="animate-pulse motion-reduce:animate-none">
      <div className="h-3 w-24 bg-navy-line" />
      <div className="mt-4 h-12 w-2/3 bg-navy-line" />
      <div className="mt-3 h-4 w-1/3 bg-navy-line/80" />
      <div className="mt-8 aspect-video bg-navy-line/70" />
    </div>
  );
}
