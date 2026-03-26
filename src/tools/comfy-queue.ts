import { QueueService } from "../services/queue-service.js";
import { ComfyQueueArgs, ComfyQueueResult } from "../types.js";

let defaultService: QueueService | null = null;

export function bindComfyQueueTool(service: QueueService) {
  defaultService = service;
}

export function createComfyQueueTool(service: QueueService) {
  return async (args: ComfyQueueArgs = {}): Promise<ComfyQueueResult> => {
    try {
      const queue = await service.getQueue(args.includeRunning ?? true);
      return {
        ok: true,
        tool: "comfy.queue",
        pending: queue.pending,
        running: queue.running
      };
    } catch (err) {
      return {
        ok: false,
        tool: "comfy.queue",
        error: err instanceof Error ? err.message : "erro ao consultar fila"
      };
    }
  };
}

export async function comfyQueueTool(args: ComfyQueueArgs = {}): Promise<ComfyQueueResult> {
  if (!defaultService) {
    return { ok: false, tool: "comfy.queue", error: "tool não inicializada" };
  }
  return createComfyQueueTool(defaultService)(args);
}
