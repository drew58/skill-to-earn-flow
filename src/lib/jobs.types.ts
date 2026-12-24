export type JobSource =
  | "RemoteOK"
  | "Remotive"
  | "Arbeitnow"
  | "Jobicy"
  | "Himalayas"
  | "WeWorkRemotely"
  | "The Muse"
  | "HN Hiring"
  | "Remote.io"
  | "The Jobs API sample";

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
