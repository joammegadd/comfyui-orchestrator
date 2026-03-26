import {
  ComfyHistoryEntry,
  ComfyImageRef,
  ComfyPromptResponse,
  ComfyQueueResponse
} from "../types.js";

export class ComfyHttpError extends Error {
  constructor(message: string, public readonly status?: number, public readonly body?: string) {
    super(message);
    this.name = "ComfyHttpError";
  }
}

export class ComfyHttpClient {
  constructor(private readonly baseUrl: string) {}

  getBaseUrl() {
    return this.baseUrl;
  }

  private buildUrl(pathname: string, query?: Record<string, string>): string {
    const url = new URL(pathname, this.baseUrl);
    if (query) {
      Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
    }
    return url.toString();
  }

  private async requestJson<T>(pathname: string, init?: RequestInit): Promise<T> {
    const res = await fetch(this.buildUrl(pathname), {
      ...init,
      headers: {
        "content-type": "application/json",
        ...(init?.headers ?? {})
      }
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new ComfyHttpError(`ComfyUI request failed: ${res.status} ${pathname}`, res.status, body);
    }

    return (await res.json()) as T;
  }

  async submitPrompt(prompt: Record<string, unknown>, clientId: string): Promise<ComfyPromptResponse> {
    return this.requestJson<ComfyPromptResponse>("/prompt", {
      method: "POST",
      body: JSON.stringify({ prompt, client_id: clientId })
    });
  }

  async getHistory(promptId: string): Promise<ComfyHistoryEntry | null> {
    const payload = await this.requestJson<Record<string, ComfyHistoryEntry>>(`/history/${promptId}`);
    return payload[promptId] ?? null;
  }

  buildViewUrl(image: ComfyImageRef): string {
    return this.buildUrl("/view", {
      filename: image.filename,
      subfolder: image.subfolder ?? "",
      type: image.type ?? "output"
    });
  }

  async listModels(type: "checkpoints" | "loras" | "vae"): Promise<string[]> {
    try {
      const data = await this.requestJson<unknown[]>(`/api/models/${type}`);
      return data.map((m) => {
        if (typeof m === "string") return m;
        if (m && typeof m === "object" && "name" in m) return String((m as { name: unknown }).name);
        return JSON.stringify(m);
      });
    } catch {
      const fallback = await this.requestJson<Record<string, unknown>>(`/object_info`);
      const nodes = fallback?.CheckpointLoaderSimple as { input?: { required?: Record<string, unknown> } };
      const ckptNames = nodes?.input?.required?.ckpt_name;
      if (type === "checkpoints" && Array.isArray(ckptNames) && Array.isArray(ckptNames[0])) {
        return ckptNames[0].map(String);
      }
      return [];
    }
  }

  async getQueue(): Promise<ComfyQueueResponse> {
    return this.requestJson<ComfyQueueResponse>("/queue");
  }

  async cancelPrompt(promptId: string): Promise<void> {
    const res = await fetch(this.buildUrl("/interrupt"), { method: "POST" });
    if (res.ok) return;

    const body = JSON.stringify({ delete: [promptId] });
    const alt = await fetch(this.buildUrl("/queue"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body
    });

    if (!alt.ok) {
      throw new ComfyHttpError(
        "ComfyUI não expõe endpoint de cancelamento compatível (/interrupt ou /queue delete).",
        alt.status,
        await alt.text().catch(() => "")
      );
    }
  }
}
