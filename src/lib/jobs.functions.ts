import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type LiveJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: "RemoteOK" | "Remotive" | "Arbeitnow" | "Jobicy";
  tags: string[];
  salary?: string;
  postedAt?: string;
  logo?: string;
  description?: string;
};

const inputSchema = z.object({
  query: z.string().trim().max(120).optional().default(""),
  limit: z.number().int().min(1).max(50).optional().default(24),
});

type RemoteOk = {
  id?: string | number;
  slug?: string;
  position?: string;
  company?: string;
  location?: string;
  url?: string;
  apply_url?: string;
  tags?: string[];
  salary_min?: number;
  salary_max?: number;
  date?: string;
  company_logo?: string;
  description?: string;
};

type Remotive = {
  id: number;
  title: string;
  company_name: string;
  candidate_required_location: string;
  url: string;
  tags?: string[];
  salary?: string;
  publication_date?: string;
  company_logo?: string;
  description?: string;
};

async function fetchRemoteOK(query: string): Promise<LiveJob[]> {
  try {
    const res = await fetch(
      query ? `https://remoteok.com/api?tag=${encodeURIComponent(query)}` : "https://remoteok.com/api",
      { headers: { "User-Agent": "AngieAI/1.0 (https://skill-to-earn-flow.lovable.app)" } },
    );
    if (!res.ok) return [];
    const raw = (await res.json()) as RemoteOk[];
    // First element is metadata
    return raw
      .filter((r) => r && r.position && r.url)
      .slice(0, 30)
      .map((r) => ({
        id: `rok-${r.id ?? r.slug}`,
        title: r.position!,
        company: r.company ?? "Unknown",
        location: r.location || "Remote",
        url: r.apply_url || r.url!,
        source: "RemoteOK" as const,
        tags: (r.tags ?? []).slice(0, 5),
        salary: r.salary_min && r.salary_max ? `$${Math.round(r.salary_min / 1000)}k–$${Math.round(r.salary_max / 1000)}k` : undefined,
        postedAt: r.date,
        logo: r.company_logo,
      }));
  } catch {
    return [];
  }
}

async function fetchRemotive(query: string): Promise<LiveJob[]> {
  try {
    const url = query
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=30`
      : `https://remotive.com/api/remote-jobs?limit=30`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs: Remotive[] };
    return (data.jobs ?? []).map((j) => ({
      id: `rmv-${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || "Remote",
      url: j.url,
      source: "Remotive" as const,
      tags: (j.tags ?? []).slice(0, 5),
      salary: j.salary || undefined,
      postedAt: j.publication_date,
      logo: j.company_logo,
    }));
  } catch {
    return [];
  }
}

async function fetchArbeitnow(query: string): Promise<LiveJob[]> {
  try {
    const res = await fetch("https://www.arbeitnow.com/api/job-board-api");
    if (!res.ok) return [];
    const data = (await res.json()) as { data: Array<{ slug: string; title: string; company_name: string; location: string; url: string; tags?: string[]; remote?: boolean; created_at?: number; description?: string }> };
    const q = query.toLowerCase();
    return (data.data ?? [])
      .filter((j) => !q || `${j.title} ${j.company_name} ${(j.tags ?? []).join(" ")}`.toLowerCase().includes(q))
      .slice(0, 30)
      .map((j) => ({
        id: `arb-${j.slug}`,
        title: j.title,
        company: j.company_name,
        location: j.location || (j.remote ? "Remote" : "—"),
        url: j.url,
        source: "Arbeitnow" as const,
        tags: (j.tags ?? []).slice(0, 5),
        postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined,
      }));
  } catch {
    return [];
  }
}

async function fetchJobicy(query: string): Promise<LiveJob[]> {
  try {
    const url = query
      ? `https://jobicy.com/api/v2/remote-jobs?count=30&tag=${encodeURIComponent(query)}`
      : `https://jobicy.com/api/v2/remote-jobs?count=30`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = (await res.json()) as { jobs?: Array<{ id: number | string; jobTitle: string; companyName: string; jobGeo?: string; url: string; jobIndustry?: string[]; annualSalaryMin?: number; annualSalaryMax?: number; salaryCurrency?: string; pubDate?: string; companyLogo?: string }> };
    return (data.jobs ?? []).map((j) => ({
      id: `jbc-${j.id}`,
      title: j.jobTitle,
      company: j.companyName,
      location: j.jobGeo || "Remote",
      url: j.url,
      source: "Jobicy" as const,
      tags: (j.jobIndustry ?? []).slice(0, 5),
      salary: j.annualSalaryMin && j.annualSalaryMax ? `${j.salaryCurrency ?? "$"}${Math.round(j.annualSalaryMin / 1000)}k–${Math.round(j.annualSalaryMax / 1000)}k` : undefined,
      postedAt: j.pubDate,
      logo: j.companyLogo,
    }));
  } catch {
    return [];
  }
}

export const fetchLiveJobs = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => inputSchema.parse(data ?? {}))
  .handler(async ({ data }) => {
    const [a, b, c, d] = await Promise.all([
      fetchRemoteOK(data.query),
      fetchRemotive(data.query),
      fetchArbeitnow(data.query),
      fetchJobicy(data.query),
    ]);
    // Interleave for source variety
    const merged: LiveJob[] = [];
    const max = Math.max(a.length, b.length, c.length, d.length);
    for (let i = 0; i < max; i++) {
      if (a[i]) merged.push(a[i]);
      if (b[i]) merged.push(b[i]);
      if (c[i]) merged.push(c[i]);
      if (d[i]) merged.push(d[i]);
    }
    return { jobs: merged.slice(0, data.limit), fetchedAt: new Date().toISOString() };
  });
