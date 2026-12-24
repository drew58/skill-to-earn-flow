import { z } from "zod";
import type { LiveJob } from "./jobs.types";

const pageSchema = z.object({
  sample: z.object({ size: z.number(), matched: z.number(), refreshed_at: z.string() }),
  next_cursor: z.string().nullish(),
  jobs: z.array(
    z.object({
      id: z.union([z.number(), z.string()]),
      title: z.string(),
      organization: z.string().nullish(),
      url: z.string(),
      posted_at: z.string().nullish(),
      locations: z.array(z.object({ label: z.string().nullish() })),
      employment_types: z.array(z.string()),
      remote: z.boolean().nullable(),
    }),
  ),
});

export async function fetchSampleJobs(title: string, cursor?: string, signal?: AbortSignal) {
  const url = new URL("https://api.thejobsapi.com/v1/demo/jobs");
  url.searchParams.set("limit", "12");
  if (title.trim()) url.searchParams.set("title", title.trim());
  if (cursor) url.searchParams.set("cursor", cursor);

  const response = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal });
  if (!response.ok) throw new Error("Could not load sample jobs.");
  const { jobs, sample, next_cursor } = pageSchema.parse(await response.json());

  const listings: LiveJob[] = jobs
    .filter((job) => URL.canParse(job.url) && new URL(job.url).protocol === "https:")
    .map((job) => ({
      id: `sample-${job.id}`,
      source: "The Jobs API sample",
      title: job.title,
      company: job.organization || "Unknown",
      location:
        job.locations
          .map((place) => place.label)
          .filter(Boolean)
          .join(" / ") || "US",
      url: job.url,
      postedAt: job.posted_at ?? undefined,
      tags: [
        ...(job.remote ? ["Remote"] : []),
        ...job.employment_types.map((type) => type.replaceAll("_", " ").toLowerCase()),
      ],
    }));
  return { jobs: listings, sample, nextCursor: next_cursor };
}
