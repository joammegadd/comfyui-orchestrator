import { ComfyHttpClient } from "../comfy/http-client.js";
import { JobStore } from "../store/job-store.js";

export class QueueService {
  constructor(
    private readonly http: ComfyHttpClient,
    private readonly store: JobStore
  ) {}

  async getQueue(includeRunning = true) {
    const q = await this.http.getQueue();
    const pending = (q.queue_pending ?? []).map((e) => e[1]);
    const running = includeRunning ? (q.queue_running ?? []).map((e) => e[1]) : [];
    return { pending, running };
  }

  async cancel(jobId: string) {
    try {
      await this.http.cancelPrompt(jobId);
      const local = this.store.get(jobId);
      if (local) {
        this.store.upsert({ ...local, status: "cancelled" });
      }
      return { cancelled: true };
    } catch (err) {
      return {
        cancelled: false,
        error: err instanceof Error ? err.message : "falha ao cancelar job"
      };
    }
  }
}
