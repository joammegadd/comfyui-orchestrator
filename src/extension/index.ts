import { initComfyuiOrchestrator } from "../index.js";
import { BridgeToolName, BridgeToolNameMap, ToolInputSchemas } from "../types.js";

type Logger = Pick<Console, "info" | "warn" | "error">;

type NotifyPayload = {
  channel: string;
  target: string;
  message: string;
};

type RuntimeMessageDispatcher = (payload: NotifyPayload) => Promise<void>;

type PluginApi = {
  logger?: Logger;
  config?: {
    plugins?: {
      entries?: Record<string, { config?: Record<string, unknown> }>;
    };
  };
  message?: { send?: (payload: NotifyPayload) => Promise<void> };
  messaging?: { send?: (payload: NotifyPayload) => Promise<void> };
  tools?: { message?: { send?: (payload: NotifyPayload) => Promise<void> } };
  runtime?: {
    channel?: {
      telegram?: {
        sendMessageTelegram?: (target: string, message: string, extra?: Record<string, unknown>) => Promise<void>;
      };
    };
  };
  registerService?: (input: { id: string; start: () => Promise<unknown> | void; stop: () => Promise<unknown> | void }) => void;
  registerTool: (input: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    execute: (_id: string, params?: Record<string, unknown>) => Promise<unknown>;
  }) => void;
};

function getLogger(api: PluginApi): Logger {
  return api?.logger ?? console;
}

export function createNotifyDispatcher(api: PluginApi, logger: Logger): RuntimeMessageDispatcher | undefined {
  const sendTelegram = api?.runtime?.channel?.telegram?.sendMessageTelegram;
  if (typeof sendTelegram === "function") {
    logger?.info?.("[comfyui-orchestrator] notify dispatcher usando runtime.channel.telegram.sendMessageTelegram");
    return async ({ channel, target, message }) => {
      if (channel !== "telegram") return;
      try {
        await sendTelegram(target, message, {});
      } catch (error) {
        logger?.warn?.("[comfyui-orchestrator] falha ao enviar notificação (telegram runtime)", error);
      }
    };
  }

  const sender = api?.message?.send ?? api?.messaging?.send ?? api?.tools?.message?.send;
  if (typeof sender === "function") {
    logger?.info?.("[comfyui-orchestrator] notify dispatcher usando sender genérico do Plugin API");
    return async ({ channel, target, message }) => {
      try {
        await sender.call(api?.message ?? api?.messaging ?? api, { channel, target, message });
      } catch (error) {
        logger?.warn?.("[comfyui-orchestrator] falha ao enviar notificação (sender)", error);
      }
    };
  }

  logger?.info?.("[comfyui-orchestrator] notify dispatcher indisponível no Plugin API; usando fallback de log.");
  return undefined;
}

function requireJobId(args: Record<string, unknown>, toolId: BridgeToolName): void {
  const jobId = args.jobId;
  if (typeof jobId !== "string" || !jobId.trim()) {
    throw new Error(`${toolId}: 'jobId' é obrigatório e deve ser string não vazia.`);
  }
}

export default function plugin(api: PluginApi) {
  const logger = getLogger(api);
  const overrides = api?.config?.plugins?.entries?.["comfyui-orchestrator"]?.config ?? {};
  const notifyDispatcher = createNotifyDispatcher(api, logger);

  const orchestrator = initComfyuiOrchestrator(overrides, {
    logger,
    notifyDispatcher
  });

  if (typeof api?.registerService === "function") {
    api.registerService({
      id: "comfyui-orchestrator.service",
      start: async () => orchestrator.start(),
      stop: async () => orchestrator.stop()
    });
  }

  const executeTool = async (toolId: BridgeToolName, internalToolId: string, params?: Record<string, unknown>) => {
    const tool = orchestrator.tools?.[internalToolId as keyof typeof orchestrator.tools];
    if (!tool) {
      throw new Error(`Tool não encontrada: ${internalToolId}`);
    }

    const input = params ?? {};

    if (toolId === "comfy_status" || toolId === "comfy_result" || toolId === "comfy_cancel") {
      requireJobId(input, toolId);
    }

    if (typeof tool === "function") {
      return tool(input as never);
    }

    throw new Error(`Tool inválida: ${internalToolId}`);
  };

  for (const [toolId, internalToolId] of Object.entries(BridgeToolNameMap) as Array<[BridgeToolName, string]>) {
    api.registerTool({
      name: toolId,
      description: `Proxy para ${internalToolId}`,
      parameters: ToolInputSchemas[toolId],
      async execute(_id, params) {
        return executeTool(toolId, internalToolId, params ?? {});
      }
    });
  }

  return {
    id: "comfyui-orchestrator",
    orchestrator
  };
}
