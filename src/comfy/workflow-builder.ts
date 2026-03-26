import { ComfyGenerateArgs } from "../types.js";

export function buildDefaultWorkflow(input: ComfyGenerateArgs): Record<string, unknown> {
  if (!input.prompt) {
    throw new Error("prompt é obrigatório quando workflow não for informado.");
  }

  const width = input.width ?? 768;
  const height = input.height ?? 768;
  const steps = input.steps ?? 24;
  const cfg = input.cfg ?? 7;
  const sampler = input.sampler ?? "dpmpp_2m";
  const scheduler = input.scheduler ?? "karras";
  const seed = input.seed ?? Math.floor(Math.random() * 0xffffffff);
  const checkpoint = input.checkpoint ?? "v1-5-pruned-emaonly.safetensors";

  return {
    "1": {
      class_type: "CheckpointLoaderSimple",
      inputs: {
        ckpt_name: checkpoint
      }
    },
    "2": {
      class_type: "CLIPTextEncode",
      inputs: {
        text: input.prompt,
        clip: ["1", 1]
      }
    },
    "3": {
      class_type: "CLIPTextEncode",
      inputs: {
        text: input.negative ?? "",
        clip: ["1", 1]
      }
    },
    "4": {
      class_type: "EmptyLatentImage",
      inputs: {
        width,
        height,
        batch_size: 1
      }
    },
    "5": {
      class_type: "KSampler",
      inputs: {
        seed,
        steps,
        cfg,
        sampler_name: sampler,
        scheduler,
        denoise: 1,
        model: ["1", 0],
        positive: ["2", 0],
        negative: ["3", 0],
        latent_image: ["4", 0]
      }
    },
    "6": {
      class_type: "VAEDecode",
      inputs: {
        samples: ["5", 0],
        vae: ["1", 2]
      }
    },
    "7": {
      class_type: "SaveImage",
      inputs: {
        filename_prefix: "openclaw",
        images: ["6", 0]
      }
    }
  };
}
