import { QueueService } from "../services/queue-service.js";
import { ComfyCancelArgs, ComfyCancelResult } from "../types.js";

let defaultService: QueueService | null = null;

export function bindComfyCancelTool(service: QueueService) {
  defaultService = service;
}

function getJobId(args?: Partial<ComfyCancelArgs>): string {
  return typeof args?.jobId === "string" ? args.jobId.trim() : "";
}

export function createComfyCancelTool(service: QueueService) {
  return async (args?: Partial<ComfyCancelArgs>): Promise<ComfyCancelResult> => {
    const jobId = getJobId(args);

    if (!jobId) {
      return {
        ok: false,
        tool: "comfy.cancel",
        jobId,
        cancelled: false,
        error: "jobId é obrigatório"
      };
    }

    try {
      const result = await service.cancel(jobId);
      return {
        ok: result.cancelled,
        tool: "comfy.cancel",
        jobId,
        cancelled: result.cancelled,
        error: result.error
      };
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.cancel",
        jobId,
        cancelled: false,
        error: err instanceof Error ? err.message : "erro ao cancelar"
      };
    }
  };
}

export async function comfyCancelTool(args?: Partial<ComfyCancelArgs>): Promise<ComfyCancelResult> {
  const jobId = getJobId(args);

  if (!defaultService) {
    return { ok: false, tool: "comfy.cancel", jobId, cancelled: false, error: "tool não inicializada" };
  }
  return createComfyCancelTool(defaultService)(args);
}
