import { loadConfig, PartialComfyPluginConfig } from "./config.js";
import { ComfyHttpClient } from "./comfy/http-client.js";
import { ComfyWsWatcher } from "./comfy/ws-watcher.js";
import { JobStore } from "./store/job-store.js";
import { GenerationService } from "./services/generation-service.js";
import { QueueService } from "./services/queue-service.js";
import { NotifyService } from "./services/notify-service.js";
import { LoggerNotifyAdapter, NotifyAdapter } from "./services/notify-adapter.js";
import { OpenClawNotifyAdapter, RuntimeMessageDispatcher } from "./services/openclaw-notify-adapter.js";
import { bindComfyCancelTool, createComfyCancelTool } from "./tools/comfy-cancel.js";
import { bindComfyGenerateTool, createComfyGenerateTool } from "./tools/comfy-generate.js";
import { bindComfyModelsTool, createComfyModelsTool } from "./tools/comfy-models.js";
import { bindComfyQueueTool, createComfyQueueTool } from "./tools/comfy-queue.js";
import { bindComfyResultTool, createComfyResultTool } from "./tools/comfy-result.js";
import { bindComfyStatusTool, createComfyStatusTool } from "./tools/comfy-status.js";

interface InitOptions {
  notifyAdapter?: NotifyAdapter;
  notifyDispatcher?: RuntimeMessageDispatcher;
  logger?: Pick<Console, "info" | "warn" | "error">;
}

export function initComfyuiOrchestrator(overrides: PartialComfyPluginConfig = {}, options: InitOptions = {}) {
  const config = loadConfig(overrides);
  const logger = options.logger ?? console;

  const store = new JobStore(config.storePath);
  const http = new ComfyHttpClient(config.baseUrl);
  const generation = new GenerationService(http, store, {
    clientId: config.clientId,
    outputType: config.outputType
  });
  const queue = new QueueService(http, store);
  const resolvedNotifyAdapter =
    options.notifyAdapter ??
    (options.notifyDispatcher ? new OpenClawNotifyAdapter(options.notifyDispatcher) : new LoggerNotifyAdapter(logger));

  const notify = new NotifyService(config.notify, resolvedNotifyAdapter);

  const wsWatcher = new ComfyWsWatcher({
    wsUrl: config.wsUrl,
    clientId: config.clientId,
    store,
    onNotifyEvent: (event) => notify.notifyEvent(event),
    logger,
    finalizeDebounceMs: config.notify.finalizeDebounceMs
  });

  const tools = {
    "comfy.generate": createComfyGenerateTool(generation),
    "comfy.status": createComfyStatusTool(generation),
    "comfy.result": createComfyResultTool(generation),
    "comfy.models": createComfyModelsTool(generation),
    "comfy.queue": createComfyQueueTool(queue),
    "comfy.cancel": createComfyCancelTool(queue)
  };

  bindComfyGenerateTool(generation);
  bindComfyStatusTool(generation);
  bindComfyResultTool(generation);
  bindComfyModelsTool(generation);
  bindComfyQueueTool(queue);
  bindComfyCancelTool(queue);

  return {
    plugin: "comfyui-orchestrator",
    status: "ready",
    config,
    services: {
      http,
      wsWatcher,
      store,
      generation,
      queue,
      notify
    },
    tools,
    start: () => wsWatcher.start(),
    stop: () => {
      notify.stop();
      return wsWatcher.stop();
    }
  };
}

const plugin = initComfyuiOrchestrator();

export default plugin;
