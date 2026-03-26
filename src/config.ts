import path from "node:path";
import { randomUUID } from "node:crypto";
import { ComfyPluginConfig, NotifyMode } from "./types.js";

export interface PartialComfyPluginConfig extends Partial<ComfyPluginConfig> {}

function parseNotifyMode(mode: string | undefined): NotifyMode {
  if (mode === "disabled" || mode === "errors-only" || mode === "milestones" || mode === "verbose") {
    return mode;
  }
  return "milestones";
}

function parseMilestones(raw: string | undefined): number[] {
  if (!raw) return [0, 25, 50, 75, 100];
  const values = raw
    .split(",")
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isFinite(value) && value >= 0 && value <= 100)
    .map((value) => Math.round(value));

  const unique = [...new Set(values)].sort((a, b) => a - b);
  return unique.length > 0 ? unique : [0, 25, 50, 75, 100];
}

function parseBool(raw: string | undefined, defaultValue: boolean): boolean {
  if (raw == null) return defaultValue;
  return ["1", "true", "yes", "on"].includes(raw.toLowerCase());
}

export function loadConfig(overrides: PartialComfyPluginConfig = {}): ComfyPluginConfig {
  const baseUrl = overrides.baseUrl ?? process.env.COMFY_BASE_URL ?? "http://127.0.0.1:8188";
  const wsUrl =
    overrides.wsUrl ??
    process.env.COMFY_WS_URL ??
    baseUrl.replace(/^http/i, "ws").replace(/\/$/, "") + "/ws";

  return {
    baseUrl: baseUrl.replace(/\/$/, ""),
    wsUrl,
    clientId: overrides.clientId ?? process.env.COMFY_CLIENT_ID ?? randomUUID(),
    storePath:
      overrides.storePath ??
      process.env.COMFY_STORE_PATH ??
      path.resolve(process.cwd(), "runtime/comfyui-jobs.json"),
    defaultCheckpoint:
      overrides.defaultCheckpoint ?? process.env.COMFY_DEFAULT_CHECKPOINT ?? "v1-5-pruned-emaonly.safetensors",
    outputType: overrides.outputType ?? process.env.COMFY_OUTPUT_TYPE ?? "output",
    notify: {
      enabled: overrides.notify?.enabled ?? parseBool(process.env.COMFY_NOTIFY_ENABLED, false),
      mode: overrides.notify?.mode ?? parseNotifyMode(process.env.COMFY_NOTIFY_MODE),
      channel: overrides.notify?.channel ?? process.env.COMFY_NOTIFY_CHANNEL ?? "telegram",
      target: overrides.notify?.target ?? process.env.COMFY_NOTIFY_TARGET ?? "",
      milestones: overrides.notify?.milestones ?? parseMilestones(process.env.COMFY_NOTIFY_MILESTONES),
      minIntervalMs: overrides.notify?.minIntervalMs ?? Number(process.env.COMFY_NOTIFY_MIN_INTERVAL_MS ?? 5000),
      includeNodeName:
        overrides.notify?.includeNodeName ?? parseBool(process.env.COMFY_NOTIFY_INCLUDE_NODE_NAME, true),
      finalizeDebounceMs:
        overrides.notify?.finalizeDebounceMs ?? Number(process.env.COMFY_NOTIFY_FINALIZE_DEBOUNCE_MS ?? 1000),
      queueMode: overrides.notify?.queueMode ?? parseBool(process.env.COMFY_NOTIFY_QUEUE_MODE, true)
    }
  };
}
