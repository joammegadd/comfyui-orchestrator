import fs from "node:fs";
import path from "node:path";
import { JobRecord } from "../types.js";

interface JobStoreShape {
  jobs: Record<string, JobRecord>;
}

export class JobStore {
  private state: JobStoreShape = { jobs: {} };

  constructor(private readonly filePath: string) {
    this.ensureLoaded();
  }

  private ensureLoaded() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });

    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), "utf-8");
      return;
    }

    try {
      const raw = fs.readFileSync(this.filePath, "utf-8");
      const parsed = JSON.parse(raw) as JobStoreShape;
      this.state.jobs = parsed.jobs ?? {};
    } catch {
      this.state = { jobs: {} };
      this.flush();
    }
  }

  private flush() {
    fs.writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), "utf-8");
  }

  upsert(job: JobRecord): JobRecord {
    const existing = this.state.jobs[job.jobId];
    const merged: JobRecord = {
      ...(existing ?? {}),
      ...job,
      createdAt: existing?.createdAt ?? job.createdAt,
      updatedAt: new Date().toISOString()
    };
    this.state.jobs[job.jobId] = merged;
    this.flush();
    return merged;
  }

  get(jobId: string): JobRecord | null {
    return this.state.jobs[jobId] ?? null;
  }

  list(): JobRecord[] {
    return Object.values(this.state.jobs).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
}
