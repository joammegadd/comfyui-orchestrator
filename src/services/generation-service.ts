import { randomUUID } from "node:crypto";
import { ComfyHttpClient } from "../comfy/http-client.js";
import { buildDefaultWorkflow } from "../comfy/workflow-builder.js";
import { JobStore } from "../store/job-store.js";
import {
  ComfyGenerateArgs,
  ComfyResultResult,
  ComfyStatusResult,
  JobRecord
} from "../types.js";

export class GenerationService {
  constructor(
    private readonly http: ComfyHttpClient,
    private readonly store: JobStore,
    private readonly defaults: { clientId: string; outputType: string }
  ) {}

  async generateFromPrompt(input: ComfyGenerateArgs) {
    const clientId = input.clientId ?? this.defaults.clientId;
    const workflow = input.workflow ?? buildDefaultWorkflow(input);
    const response = await this.http.submitPrompt(workflow, clientId);

    const now = new Date().toISOString();
    const record: JobRecord = {
      jobId: response.prompt_id,
      comfyPromptId: response.prompt_id,
      clientId,
      status: "queued",
      progress: 0,
      createdAt: now,
      updatedAt: now,
      prompt: input.prompt,
      negative: input.negative,
      workflow
    };

    this.store.upsert(record);

    return {
      jobId: response.prompt_id,
      status: "queued" as const,
      queuedAt: now
    };
  }

  async getStatus(jobId: string): Promise<ComfyStatusResult> {
    const local = this.store.get(jobId);

    let historyStatus: string | undefined;
    let source: ComfyStatusResult["source"] = "store";

    try {
      const history = await this.http.getHistory(jobId);
      if (history?.status?.status_str) {
        historyStatus = history.status.status_str;
      } else if (history) {
        historyStatus = "done";
      }
    } catch {
      // keep store-only status
    }

    if (!local && !historyStatus) {
      return { ok: false, tool: "comfy.status", jobId, error: "job não encontrado" };
    }

    const normalized = this.normalizeStatus(historyStatus ?? local?.status);

    if (historyStatus && local) source = "merged";
    if (historyStatus && !local) source = "history";

    return {
      ok: true,
      tool: "comfy.status",
      jobId,
      status: normalized,
      progress: local?.progress,
      currentNode: local?.currentNode,
      source
    };
  }

  async getResult(jobId: string): Promise<ComfyResultResult> {
    const history = await this.http.getHistory(jobId);
    if (!history) {
      return {
        ok: false,
        tool: "comfy.result",
        jobId,
        error: "resultado ainda não disponível no /history"
      };
    }

    const images = Object.values(history.outputs ?? {})
      .flatMap((nodeOutput) => nodeOutput.images ?? [])
      .map((img) => ({ ...img, viewUrl: this.http.buildViewUrl({ ...img, type: img.type ?? this.defaults.outputType }) }));

    const status = images.length > 0 ? "done" : this.normalizeStatus(history.status?.status_str);

    this.store.upsert({
      ...(this.store.get(jobId) ?? {
        jobId,
        clientId: randomUUID(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: "unknown"
      }),
      status,
      outputs: images,
      progress: status === "done" ? 100 : undefined
    });

    return {
      ok: true,
      tool: "comfy.result",
      jobId,
      status,
      images
    };
  }

  async getModels(type: "checkpoints" | "loras" | "vae" | "all" = "all") {
    if (type === "all") {
      const [checkpoints, loras, vae] = await Promise.all([
        this.http.listModels("checkpoints"),
        this.http.listModels("loras"),
        this.http.listModels("vae")
      ]);
      return { checkpoints, loras, vae };
    }

    const list = await this.http.listModels(type);
    return { [type]: list };
  }

  private normalizeStatus(raw: string | undefined): JobRecord["status"] {
    if (!raw) return "unknown";
    const s = raw.toLowerCase();
    if (s.includes("error")) return "error";
    if (s.includes("run") || s.includes("execut")) return "running";
    if (s.includes("queue")) return "queued";
    if (s.includes("cancel")) return "cancelled";
    if (s.includes("success") || s.includes("done") || s.includes("complete")) return "done";
    return "unknown";
  }
}
