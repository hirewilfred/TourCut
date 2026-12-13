/**
 * Starts the render worker (GitHub Actions workflow "Render films") right after a
 * film is queued. Needs GITHUB_DISPATCH_TOKEN: a fine-grained token with
 * "Contents: Read and write" on the TourCut repo (required for repository_dispatch).
 * Without it, the hourly schedule in the workflow still picks the job up.
 */
export async function triggerRender(): Promise<{ notice: string | null }> {
  const token = process.env.GITHUB_DISPATCH_TOKEN?.trim();
  const repo = process.env.GITHUB_RENDER_REPO?.trim() || "hirewilfred/TourCut";
  if (!token) {
    return {
      notice:
        "Film queued. The render worker checks the queue every hour; add GITHUB_DISPATCH_TOKEN to start renders right away.",
    };
  }
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/dispatches`, {
      method: "POST",
      redirect: "error",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ event_type: "render" }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 204) return { notice: null };
    console.error("render dispatch rejected", response.status);
    return {
      notice: "Film queued. The render worker could not be started now; it will pick the film up within the hour.",
    };
  } catch (error) {
    console.error("render dispatch failed", error instanceof Error ? error.message : error);
    return {
      notice: "Film queued. The render worker could not be started now; it will pick the film up within the hour.",
    };
  }
}
