import { GenerationService } from "../services/generation-service.js";
import { ComfyModelsArgs, ComfyModelsResult } from "../types.js";

let defaultService: GenerationService | null = null;

export function bindComfyModelsTool(service: GenerationService) {
  defaultService = service;
}

export function createComfyModelsTool(service: GenerationService) {
  return async (args: ComfyModelsArgs = {}): Promise<ComfyModelsResult> => {
    try {
      const data = await service.getModels(args.type ?? "all");
      return {
        ok: true,
        tool: "comfy.models",
        checkpoints: data.checkpoints,
        loras: data.loras,
        vae: data.vae
      };
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.models",
        error: err instanceof Error ? err.message : "erro ao listar modelos"
      };
    }
  };
}

export async function comfyModelsTool(args: ComfyModelsArgs = {}): Promise<ComfyModelsResult> {
  if (!defaultService) {
    return { ok: false, tool: "comfy.models", error: "tool não inicializada" };
  }
  return createComfyModelsTool(defaultService)(args);
}
