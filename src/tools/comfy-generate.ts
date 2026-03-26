import { GenerationService } from "../services/generation-service.js";
import { ComfyGenerateArgs, ComfyGenerateResult } from "../types.js";

let defaultService: GenerationService | null = null;

export function bindComfyGenerateTool(service: GenerationService) {
  defaultService = service;
}

export function createComfyGenerateTool(service: GenerationService) {
  return async (args: ComfyGenerateArgs = {}): Promise<ComfyGenerateResult> => {
    try {
      const result = await service.generateFromPrompt(args);
      return {
        ok: true,
        tool: "comfy.generate",
        ...result
      };
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.generate",
        error: err instanceof Error ? err.message : "erro ao gerar"
      };
    }
  };
}

export async function comfyGenerateTool(args: ComfyGenerateArgs = {}): Promise<ComfyGenerateResult> {
  if (!defaultService) {
    return { ok: false, tool: "comfy.generate", error: "tool não inicializada" };
  }
  return createComfyGenerateTool(defaultService)(args);
}
