import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type { JobSource, LiveJob } from "./jobs.types";

export const fetchLiveJobs = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) =>
    z
      .object({
        query: z.string().trim().max(160).optional().default(""),
        limit: z.number().int().min(1).max(60).optional().default(30),
        strict: z.boolean().optional().default(true),
      })
      .parse(data ?? {}),
  )
  .handler(async ({ data }) => {
    const { aggregateJobs } = await import("./jobs.server");
    return aggregateJobs(data.query, data.limit, data.strict);
  });
