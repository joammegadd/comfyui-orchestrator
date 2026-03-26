import { NotifyConfig, NotifyEvent } from "../types.js";
import { LoggerNotifyAdapter, NotifyAdapter } from "./notify-adapter.js";

export class NotifyService {
  private readonly dedupe = new Set<string>();
  private readonly pending = new Map<string, { readyAt: number; payload: { message: string; level: "info" | "error"; jobId: string } }>();
  private lastGlobalSentAt = 0;
  private readonly lastJobSentAt = new Map<string, number>();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly config: NotifyConfig,
    private readonly adapter: NotifyAdapter = new LoggerNotifyAdapter(),
    private readonly now: () => number = () => Date.now()
  ) {}

  async notifyEvent(event: NotifyEvent): Promise<void> {
    if (!this.shouldNotify(event)) return;

    const isQueueEvent = event.jobId === "queue";
    const key = this.buildDedupeKey(event);
    if (!isQueueEvent && this.dedupe.has(key)) return;

    const payload = this.formatMessage(event);
    if (!payload) return;

    if (!isQueueEvent) this.dedupe.add(key);
    const readyAt = this.calculateReadyAt(event.jobId);
    const id = `${event.jobId}:${event.eventType}:${event.milestone ?? "na"}`;
    this.pending.set(id, { readyAt, payload: { ...payload, jobId: event.jobId } });

    this.scheduleFlush();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private shouldNotify(event: NotifyEvent): boolean {
    if (!this.config.enabled) return false;
    if (this.config.mode === "disabled") return false;
    if (this.config.mode === "errors-only" && event.eventType !== "error") return false;

    if (event.eventType === "progress" && this.config.mode === "milestones") {
      if (typeof event.milestone !== "number") return false;
      return this.config.milestones.includes(event.milestone);
    }

    return true;
  }

  private buildDedupeKey(event: NotifyEvent): string {
    return [event.jobId, event.eventType, event.milestone ?? "na"].join(":");
  }

  private calculateReadyAt(jobId: string): number {
    const now = this.now();
    const globalReady = this.lastGlobalSentAt + this.config.minIntervalMs;
    const jobReady = (this.lastJobSentAt.get(jobId) ?? 0) + this.config.minIntervalMs;
    return Math.max(now, globalReady, jobReady);
  }

  private scheduleFlush() {
    if (this.timer) clearTimeout(this.timer);

    const next = [...this.pending.values()].sort((a, b) => a.readyAt - b.readyAt)[0];
    if (!next) return;

    const waitMs = Math.max(next.readyAt - this.now(), 0);
    this.timer = setTimeout(() => {
      void this.flushReady();
    }, waitMs);
  }

  private async flushReady() {
    this.timer = null;
    const now = this.now();

    const readyEntries = [...this.pending.entries()]
      .filter(([, queued]) => queued.readyAt <= now)
      .sort((a, b) => a[1].readyAt - b[1].readyAt);

    if (readyEntries.length === 0) {
      this.scheduleFlush();
      return;
    }

    for (const [id, queued] of readyEntries) {
      await this.adapter.send({
        channel: this.config.channel,
        target: this.config.target,
        message: queued.payload.message,
        jobId: queued.payload.jobId,
        level: queued.payload.level
      });

      const sentAt = this.now();
      this.lastGlobalSentAt = sentAt;
      this.lastJobSentAt.set(queued.payload.jobId, sentAt);
      this.pending.delete(id);
    }

    this.scheduleFlush();
  }

  private formatMessage(event: NotifyEvent): { message: string; level: "info" | "error" } | null {
    const nodeName = this.config.includeNodeName && event.currentNode ? ` (${event.currentNode})` : "";

    if (event.eventType === "start") {
      if (this.config.queueMode) {
        return { message: "🧠 Imagem sendo processada...", level: "info" };
      }
      return { message: `🎨 Job ${event.jobId} iniciou${nodeName}`, level: "info" };
    }

    if (event.eventType === "progress") {
      const progress = event.milestone ?? event.progress;
      if (typeof progress !== "number") return null;
      return { message: `🎨 Job ${event.jobId}: ${progress}%${nodeName}`, level: "info" };
    }

    if (event.eventType === "done") {
      if (this.config.queueMode) {
        return { message: "✅ As imagens foram finalizadas.", level: "info" };
      }
      return { message: `✅ Job ${event.jobId} concluído`, level: "info" };
    }

    if (event.eventType === "error") {
      const reason = event.error ?? "execution_error";
      return { message: `❌ Job ${event.jobId} falhou: ${reason}${nodeName}`, level: "error" };
    }

    return null;
  }
}
