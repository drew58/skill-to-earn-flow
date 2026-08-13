import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type JobSource =
  | "RemoteOK"
  | "Remotive"
  | "Arbeitnow"
  | "Jobicy"
  | "Himalayas"
  | "WeWorkRemotely"
  | "The Muse"
  | "HN Hiring"
  | "Remote.io";

export type LiveJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: JobSource;
  tags: string[];
  salary?: string;
  postedAt?: string;
  logo?: string;
  description?: string;
  score?: number;
};

const inputSchema = z.object({
  query: z.string().trim().max(160).optional().default(""),
  limit: z.number().int().min(1).max(60).optional().default(30),
  strict: z.boolean().optional().default(true),
});

const UA = { "User-Agent": "AngieAI/1.0 (https://skill-to-earn-flow.lovable.app)" };

async function getJSON<T>(url: string, ms = 8000): Promise<T | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const res = await fetch(url, { headers: { ...UA, Accept: "application/json" }, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function getText(url: string, ms = 8000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), ms);
    const res = await fetch(url, { headers: UA, signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

function stripHtml(s?: string) {
  if (!s) return undefined;
  return s.replace(/<[^>]*>/g, " ").replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim().slice(0, 400);
}

/* ------------------------------- sources ------------------------------- */

async function fetchRemoteOK(query: string): Promise<LiveJob[]> {
  const raw = await getJSON<any[]>(
    query ? `https://remoteok.com/api?tag=${encodeURIComponent(query)}` : "https://remoteok.com/api",
  );
  if (!raw) return [];
  return raw
    .filter((r) => r && r.position && r.url)
    .slice(0, 40)
    .map((r) => ({
      id: `rok-${r.id ?? r.slug}`,
      title: r.position as string,
      company: r.company ?? "Unknown",
      location: r.location || "Remote",
      url: r.apply_url || r.url,
      source: "RemoteOK" as const,
      tags: (r.tags ?? []).slice(0, 5),
      salary:
        r.salary_min && r.salary_max
          ? `$${Math.round(r.salary_min / 1000)}k–$${Math.round(r.salary_max / 1000)}k`
          : undefined,
      postedAt: r.date,
      logo: r.company_logo,
      description: stripHtml(r.description),
    }));
}

async function fetchRemotive(query: string): Promise<LiveJob[]> {
  const data = await getJSON<{ jobs?: any[] }>(
    query
      ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=40`
      : `https://remotive.com/api/remote-jobs?limit=40`,
  );
  return (data?.jobs ?? []).map((j) => ({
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
    description: stripHtml(j.description),
  }));
}

async function fetchArbeitnow(): Promise<LiveJob[]> {
  const data = await getJSON<{ data?: any[] }>("https://www.arbeitnow.com/api/job-board-api");
  return (data?.data ?? []).slice(0, 100).map((j) => ({
    id: `arb-${j.slug}`,
    title: j.title,
    company: j.company_name,
    location: j.location || (j.remote ? "Remote" : "—"),
    url: j.url,
    source: "Arbeitnow" as const,
    tags: (j.tags ?? []).slice(0, 5),
    postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : undefined,
    description: stripHtml(j.description),
  }));
}

async function fetchJobicy(query: string): Promise<LiveJob[]> {
  const data = await getJSON<{ jobs?: any[] }>(
    query
      ? `https://jobicy.com/api/v2/remote-jobs?count=40&tag=${encodeURIComponent(query)}`
      : `https://jobicy.com/api/v2/remote-jobs?count=40`,
  );
  return (data?.jobs ?? []).map((j) => ({
    id: `jbc-${j.id}`,
    title: j.jobTitle,
    company: j.companyName,
    location: j.jobGeo || "Remote",
    url: j.url,
    source: "Jobicy" as const,
    tags: (j.jobIndustry ?? []).slice(0, 5),
    salary:
      j.annualSalaryMin && j.annualSalaryMax
        ? `${j.salaryCurrency ?? "$"}${Math.round(j.annualSalaryMin / 1000)}k–${Math.round(j.annualSalaryMax / 1000)}k`
        : undefined,
    postedAt: j.pubDate,
    logo: j.companyLogo,
    description: stripHtml(j.jobExcerpt || j.jobDescription),
  }));
}

async function fetchHimalayas(): Promise<LiveJob[]> {
  const data = await getJSON<{ jobs?: any[] }>("https://himalayas.app/jobs/api?limit=50");
  return (data?.jobs ?? []).map((j) => ({
    id: `him-${j.guid ?? j.title}`,
    title: j.title,
    company: j.companyName,
    location: (j.locationRestrictions ?? []).join(", ") || "Remote",
    url: j.applicationLink || j.url || "https://himalayas.app/jobs",
    source: "Himalayas" as const,
    tags: (j.categories ?? j.seniority ?? []).slice(0, 5),
    salary: j.minSalary && j.maxSalary ? `$${Math.round(j.minSalary / 1000)}k–$${Math.round(j.maxSalary / 1000)}k` : undefined,
    postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : undefined,
    logo: j.companyLogo,
    description: stripHtml(j.excerpt || j.description),
  }));
}

async function fetchWeWorkRemotely(): Promise<LiveJob[]> {
  const xml = await getText("https://weworkremotely.com/remote-jobs.rss");
  if (!xml) return [];
  const items = xml.split("<item>").slice(1, 60);
  return items
    .map((raw, i) => {
      const pick = (tag: string) => {
        const m = raw.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
        return m?.[1]?.trim();
      };
      const title = pick("title");
      const link = pick("link");
      if (!title || !link) return null;
      const [companyPart, ...rest] = title.split(":");
      return {
        id: `wwr-${i}-${link.slice(-24)}`,
        title: (rest.join(":") || title).trim(),
        company: rest.length ? companyPart.trim() : "See listing",
        location: pick("region") || "Remote",
        url: link,
        source: "WeWorkRemotely" as const,
        tags: [pick("category")].filter(Boolean).slice(0, 3) as string[],
        postedAt: pick("pubDate") ? new Date(pick("pubDate")!).toISOString() : undefined,
        description: stripHtml(pick("description")),
      } satisfies LiveJob;
    })
    .filter(Boolean) as LiveJob[];
}

async function fetchTheMuse(query: string): Promise<LiveJob[]> {
  const data = await getJSON<{ results?: any[] }>(
    `https://www.themuse.com/api/public/jobs?page=1&descending=true${query ? `&category=${encodeURIComponent(query)}` : ""}`,
  );
  return (data?.results ?? []).slice(0, 40).map((j) => ({
    id: `muse-${j.id}`,
    title: j.name,
    company: j.company?.name ?? "Unknown",
    location: (j.locations ?? []).map((l: any) => l.name).join(", ") || "—",
    url: j.refs?.landing_page ?? "https://www.themuse.com/jobs",
    source: "The Muse" as const,
    tags: (j.categories ?? []).map((c: any) => c.name).slice(0, 4),
    postedAt: j.publication_date,
    description: stripHtml(j.contents),
  }));
}

async function fetchRemoteIO(): Promise<LiveJob[]> {
  const xml = await getText("https://www.remote.io/remote-jobs.rss");
  if (!xml) return [];
  const items = xml.split("<item>").slice(1, 50);
  return items
    .map((raw, i) => {
      const pick = (tag: string) => {
        const m = raw.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`));
        return m?.[1]?.trim();
      };
      const title = pick("title");
      const link = pick("link");
      if (!title || !link) return null;
      const [t, company] = title.split(/\s+at\s+/i);
      return {
        id: `rio-${i}-${link.slice(-24)}`,
        title: t.trim(),
        company: (company ?? "See listing").trim(),
        location: "Remote",
        url: link,
        source: "Remote.io" as const,
        tags: [],
        postedAt: pick("pubDate") ? new Date(pick("pubDate")!).toISOString() : undefined,
        description: stripHtml(pick("description")),
      } satisfies LiveJob;
    })
    .filter(Boolean) as LiveJob[];
}

async function fetchHNHiring(query: string): Promise<LiveJob[]> {
  const data = await getJSON<{ hits?: any[] }>(
    `https://hn.algolia.com/api/v1/search?tags=comment&query=${encodeURIComponent(`${query || "remote"} hiring`)}&hitsPerPage=25`,
  );
  return (data?.hits ?? [])
    .filter((h) => h.comment_text && h.comment_text.length > 120)
    .map((h) => {
      const text = stripHtml(h.comment_text) ?? "";
      const first = text.split(/[|·\n]/)[0].slice(0, 90);
      return {
        id: `hn-${h.objectID}`,
        title: first || "Hiring post",
        company: h.author ? `via HN (${h.author})` : "via HN",
        location: /remote/i.test(text) ? "Remote" : "—",
        url: `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: "HN Hiring" as const,
        tags: [],
        postedAt: h.created_at,
        description: text,
      } satisfies LiveJob;
    });
}

/* ------------------------------- matching ------------------------------- */

const STOP = new Set([
  "the","and","for","with","a","an","of","to","in","on","at","or","job","jobs","work","remote","role","roles","hiring","position",
]);

function tokens(q: string) {
  return Array.from(
    new Set(
      q
        .toLowerCase()
        .replace(/[^a-z0-9+#. ]/g, " ")
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 1 && !STOP.has(t)),
    ),
  );
}

function scoreJob(job: LiveJob, terms: string[]) {
  if (!terms.length) return 1;
  const title = job.title.toLowerCase();
  const tagStr = job.tags.join(" ").toLowerCase();
  const body = `${job.company} ${job.location} ${job.description ?? ""}`.toLowerCase();
  let score = 0;
  let hits = 0;
  for (const t of terms) {
    let s = 0;
    if (title.includes(t)) s += 10;
    if (tagStr.includes(t)) s += 6;
    if (body.includes(t)) s += 2;
    if (s > 0) hits += 1;
    score += s;
  }
  // full phrase bonus
  const phrase = terms.join(" ");
  if (title.includes(phrase)) score += 12;
  // coverage bonus: reward jobs matching most of the query
  score += Math.round((hits / terms.length) * 10);
  return hits === 0 ? 0 : score;
}

function recencyBoost(job: LiveJob) {
  if (!job.postedAt) return 0;
  const days = (Date.now() - new Date(job.postedAt).getTime()) / 86_400_000;
  if (Number.isNaN(days)) return 0;
  if (days <= 2) return 6;
  if (days <= 7) return 4;
  if (days <= 21) return 2;
  return 0;
}

export const fetchLiveJobs = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => inputSchema.parse(data ?? {}))
  .handler(async ({ data }) => {
    const q = data.query;
    const results = await Promise.all([
      fetchRemoteOK(q),
      fetchRemotive(q),
      fetchArbeitnow(),
      fetchJobicy(q),
      fetchHimalayas(),
      fetchWeWorkRemotely(),
      fetchTheMuse(q),
      fetchRemoteIO(),
      fetchHNHiring(q),
    ]);

    const all = results.flat().filter((j) => j && j.title && j.url);

    // de-dupe by title+company
    const seen = new Set<string>();
    const unique: LiveJob[] = [];
    for (const j of all) {
      const key = `${j.title.toLowerCase().trim()}|${j.company.toLowerCase().trim()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(j);
    }

    const terms = tokens(q);
    const scored = unique
      .map((j) => ({ ...j, score: scoreJob(j, terms) + recencyBoost(j) }))
      .filter((j) => (terms.length && data.strict ? j.score > 0 : true))
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    // If a strict search returns too little, fall back to loose relevance ordering
    let jobs = scored;
    if (terms.length && jobs.length < 6) {
      jobs = unique
        .map((j) => ({ ...j, score: scoreJob(j, terms) + recencyBoost(j) }))
        .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    }

    const sources = Array.from(new Set(jobs.slice(0, data.limit).map((j) => j.source)));

    return {
      jobs: jobs.slice(0, data.limit),
      total: jobs.length,
      sources,
      query: q,
      fetchedAt: new Date().toISOString(),
    };
  });
