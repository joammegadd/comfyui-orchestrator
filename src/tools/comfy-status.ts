import { GenerationService } from "../services/generation-service.js";
import { ComfyStatusArgs, ComfyStatusResult } from "../types.js";

let defaultService: GenerationService | null = null;

export function bindComfyStatusTool(service: GenerationService) {
  defaultService = service;
}

function getJobId(args?: Partial<ComfyStatusArgs>): string {
  return typeof args?.jobId === "string" ? args.jobId.trim() : "";
}

export function createComfyStatusTool(service: GenerationService) {
  return async (args?: Partial<ComfyStatusArgs>): Promise<ComfyStatusResult> => {
    const jobId = getJobId(args);

    if (!jobId) {
      return {
        ok: false,
        tool: "comfy.status",
        jobId,
        error: "jobId é obrigatório"
      };
    }

    try {
      return await service.getStatus(jobId);
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.status",
        jobId,
        error: err instanceof Error ? err.message : "erro ao consultar status"
      };
    }
  };
}

export async function comfyStatusTool(args?: Partial<ComfyStatusArgs>): Promise<ComfyStatusResult> {
  const jobId = getJobId(args);

  if (!defaultService) {
    return { ok: false, tool: "comfy.status", jobId, error: "tool não inicializada" };
  }
  return createComfyStatusTool(defaultService)(args);
}
