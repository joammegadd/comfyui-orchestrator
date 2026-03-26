import WebSocket from "ws";
import { NotifyEvent } from "../types.js";
import { JobStore } from "../store/job-store.js";

interface WsWatcherOptions {
  wsUrl: string;
  clientId: string;
  store: JobStore;
  onNotifyEvent?: (event: NotifyEvent) => void | Promise<void>;
  logger?: Pick<Console, "info" | "warn" | "error">;
  finalizeDebounceMs?: number;
}

export class ComfyWsWatcher {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private stopping = false;

  private lastQueueRemaining: number | null = null;
  private doneDebounceTimer: NodeJS.Timeout | null = null;

  constructor(private readonly options: WsWatcherOptions) {}

  start() {
    this.stopping = false;
    this.connect();
    return { started: true, wsUrl: this.options.wsUrl };
  }

  stop() {
    this.stopping = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.doneDebounceTimer) clearTimeout(this.doneDebounceTimer);
    this.doneDebounceTimer = null;
    this.ws?.close();
    this.ws = null;
    return { stopped: true };
  }

  private connect() {
    const url = new URL(this.options.wsUrl);
    url.searchParams.set("clientId", this.options.clientId);

    this.ws = new WebSocket(url.toString());

    this.ws.on("open", () => {
      this.reconnectAttempts = 0;
      this.options.logger?.info?.(`[comfy-ws] connected ${url.toString()}`);
    });

    this.ws.on("message", (raw: WebSocket.RawData) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; data?: Record<string, unknown> };
        this.handleMessage(msg.type ?? "unknown", msg.data ?? {});
      } catch (err) {
        this.options.logger?.warn?.(`[comfy-ws] invalid message: ${(err as Error).message}`);
      }
    });

    this.ws.on("close", () => {
      this.options.logger?.warn?.("[comfy-ws] disconnected");
      this.scheduleReconnect();
    });

    this.ws.on("error", (err: Error) => {
      this.options.logger?.warn?.(`[comfy-ws] error: ${err.message}`);
    });
  }

  private scheduleReconnect() {
    if (this.stopping) return;
    this.reconnectAttempts += 1;
    const backoffMs = Math.min(1000 * 2 ** Math.min(this.reconnectAttempts, 5), 15000);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), backoffMs);
  }

  private handleMessage(type: string, data: Record<string, unknown>) {
    if (type !== "status") return;

    const queueRemaining = this.extractQueueRemaining(data);
    if (queueRemaining == null) return;

    const prev = this.lastQueueRemaining;
    this.lastQueueRemaining = queueRemaining;

    if (queueRemaining > 0) {
      if (this.doneDebounceTimer) {
        clearTimeout(this.doneDebounceTimer);
        this.doneDebounceTimer = null;
      }

      if (prev === null || prev <= 0) {
        this.emitNotify({
          jobId: "queue",
          eventType: "start",
          status: "running"
        });
      }
      return;
    }

    if (queueRemaining === 0 && prev != null && prev > 0) {
      if (this.doneDebounceTimer) clearTimeout(this.doneDebounceTimer);

      const debounceMs = this.options.finalizeDebounceMs ?? 1000;
      this.doneDebounceTimer = setTimeout(() => {
        if (this.lastQueueRemaining === 0) {
          this.emitNotify({
            jobId: "queue",
            eventType: "done",
            status: "done",
            progress: 100,
            milestone: 100
          });
        }
        this.doneDebounceTimer = null;
      }, debounceMs);
    }
  }

  private emitNotify(event: NotifyEvent) {
    if (!this.options.onNotifyEvent) return;
    try {
      void this.options.onNotifyEvent(event);
    } catch (err) {
      this.options.logger?.warn?.(`[comfy-ws] notify callback failed: ${(err as Error).message}`);
    }
  }

  private extractQueueRemaining(data: Record<string, unknown>): number | null {
    const status = data.status;
    if (!status || typeof status !== "object") return null;

    const execInfo = (status as Record<string, unknown>).exec_info;
    if (!execInfo || typeof execInfo !== "object") return null;

    const queueRemaining = (execInfo as Record<string, unknown>).queue_remaining;
    const parsed = Number(queueRemaining);
    return Number.isFinite(parsed) ? parsed : null;
  }
}
