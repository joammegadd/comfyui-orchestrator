export type JobStatus = "queued" | "running" | "done" | "error" | "cancelled" | "unknown";

export interface ComfyImageRef {
  filename: string;
  subfolder?: string;
  type?: string;
}

export interface JobRecord {
  jobId: string;
  clientId: string;
  status: JobStatus;
  progress?: number;
  currentNode?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
  prompt?: string;
  negative?: string;
  workflow?: Record<string, unknown>;
  comfyPromptId?: string;
  outputs?: ComfyImageRef[];
}

export interface ComfyGenerateArgs {
  prompt?: string;
  negative?: string;
  width?: number;
  height?: number;
  steps?: number;
  cfg?: number;
  sampler?: string;
  scheduler?: string;
  seed?: number;
  checkpoint?: string;
  workflow?: Record<string, unknown>;
  clientId?: string;
}

export interface ComfyGenerateResult {
  ok: boolean;
  tool: "comfy.generate";
  jobId?: string;
  status?: JobStatus;
  queuedAt?: string;
  error?: string;
}

export interface ComfyStatusArgs {
  jobId: string;
}

export interface ComfyStatusResult {
  ok: boolean;
  tool: "comfy.status";
  jobId: string;
  status?: JobStatus;
  progress?: number;
  currentNode?: string;
  error?: string;
  source?: "store" | "history" | "merged";
}

export interface ComfyResultArgs {
  jobId: string;
}

export interface ComfyResultImage extends ComfyImageRef {
  viewUrl: string;
}

export interface ComfyResultResult {
  ok: boolean;
  tool: "comfy.result";
  jobId: string;
  status?: JobStatus;
  images?: ComfyResultImage[];
  error?: string;
}

export interface ComfyModelsArgs {
  type?: "checkpoints" | "loras" | "vae" | "all";
}

export interface ComfyModelsResult {
  ok: boolean;
  tool: "comfy.models";
  checkpoints?: string[];
  loras?: string[];
  vae?: string[];
  error?: string;
}

export interface ComfyQueueArgs {
  includeRunning?: boolean;
}

export interface ComfyQueueResult {
  ok: boolean;
  tool: "comfy.queue";
  pending?: string[];
  running?: string[];
  error?: string;
}

export interface ComfyCancelArgs {
  jobId: string;
}

export interface ComfyCancelResult {
  ok: boolean;
  tool: "comfy.cancel";
  jobId: string;
  cancelled?: boolean;
  error?: string;
}

export type ToolInputSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required?: string[];
  additionalProperties?: boolean;
};

export const ToolInputSchemas = {
  comfy_generate: {
    type: "object",
    properties: {
      prompt: { type: "string" },
      negative: { type: "string" },
      width: { type: "number" },
      height: { type: "number" },
      steps: { type: "number" },
      cfg: { type: "number" },
      sampler: { type: "string" },
      scheduler: { type: "string" },
      seed: { type: "number" },
      checkpoint: { type: "string" },
      workflow: { type: "object" },
      clientId: { type: "string" }
    },
    required: []
  },
  comfy_status: {
    type: "object",
    properties: {
      jobId: { type: "string" }
    },
    required: ["jobId"]
  },
  comfy_result: {
    type: "object",
    properties: {
      jobId: { type: "string" }
    },
    required: ["jobId"]
  },
  comfy_models: {
    type: "object",
    properties: {
      type: {
        type: "string",
        enum: ["checkpoints", "loras", "vae", "all"]
      }
    },
    required: []
  },
  comfy_queue: {
    type: "object",
    properties: {
      includeRunning: { type: "boolean" }
    },
    required: []
  },
  comfy_cancel: {
    type: "object",
    properties: {
      jobId: { type: "string" }
    },
    required: ["jobId"]
  }
} as const satisfies Record<string, ToolInputSchema>;

export const BridgeToolNameMap = {
  comfy_generate: "comfy.generate",
  comfy_status: "comfy.status",
  comfy_result: "comfy.result",
  comfy_models: "comfy.models",
  comfy_queue: "comfy.queue",
  comfy_cancel: "comfy.cancel"
} as const;

export type BridgeToolName = keyof typeof BridgeToolNameMap;
export type InternalToolName = (typeof BridgeToolNameMap)[BridgeToolName];

export interface ComfyPromptResponse {
  prompt_id: string;
  number?: number;
  node_errors?: Record<string, unknown>;
}

export interface ComfyHistoryEntry {
  outputs?: Record<string, { images?: ComfyImageRef[] }>;
  status?: { status_str?: string; completed?: boolean };
}

export interface ComfyQueueResponse {
  queue_running?: Array<[number, string, unknown, unknown]>;
  queue_pending?: Array<[number, string, unknown, unknown]>;
}

export type NotifyMode = "disabled" | "errors-only" | "milestones" | "verbose";

export interface NotifyConfig {
  enabled: boolean;
  mode: NotifyMode;
  channel: string;
  target: string;
  milestones: number[];
  minIntervalMs: number;
  includeNodeName: boolean;
  finalizeDebounceMs: number;
  queueMode: boolean;
}

export type NotifyEventType = "start" | "progress" | "done" | "error";

export interface NotifyEvent {
  jobId: string;
  eventType: NotifyEventType;
  status?: JobStatus;
  progress?: number;
  milestone?: number;
  currentNode?: string;
  error?: string;
  timestamp?: string;
}

export interface ComfyPluginConfig {
  baseUrl: string;
  wsUrl: string;
  clientId: string;
  storePath: string;
  defaultCheckpoint: string;
  outputType: string;
  notify: NotifyConfig;
}

export interface WsEvent {
  type: string;
  data?: Record<string, unknown>;
}
