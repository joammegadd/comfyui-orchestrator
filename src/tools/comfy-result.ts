import { GenerationService } from "../services/generation-service.js";
import { ComfyResultArgs, ComfyResultResult } from "../types.js";

let defaultService: GenerationService | null = null;

export function bindComfyResultTool(service: GenerationService) {
  defaultService = service;
}

function getJobId(args?: Partial<ComfyResultArgs>): string {
  return typeof args?.jobId === "string" ? args.jobId.trim() : "";
}

export function createComfyResultTool(service: GenerationService) {
  return async (args?: Partial<ComfyResultArgs>): Promise<ComfyResultResult> => {
    const jobId = getJobId(args);

    if (!jobId) {
      return {
        ok: false,
        tool: "comfy.result",
        jobId,
        error: "jobId é obrigatório"
      };
    }

    try {
      return await service.getResult(jobId);
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.result",
        jobId,
        error: err instanceof Error ? err.message : "erro ao obter resultado"
      };
    }
  };
}

export async function comfyResultTool(args?: Partial<ComfyResultArgs>): Promise<ComfyResultResult> {
  const jobId = getJobId(args);

  if (!defaultService) {
    return { ok: false, tool: "comfy.result", jobId, error: "tool não inicializada" };
  }
  return createComfyResultTool(defaultService)(args);
}
