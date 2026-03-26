import { initComfyuiOrchestrator } from "../index.js";

async function run() {
  const plugin = initComfyuiOrchestrator(
    {
      notify: {
        enabled: true,
        mode: "verbose",
        channel: "telegram",
        target: "local-runtime-test",
        milestones: [25, 50, 75, 100],
        minIntervalMs: 10,
        includeNodeName: true,
        finalizeDebounceMs: 1000,
        queueMode: true
      }
    },
    {
      notifyDispatcher: async (input) => {
        console.log("[mock-runtime-dispatch]", JSON.stringify(input));
      }
    }
  );

  await plugin.services.notify.notifyEvent({
    jobId: "runtime-smoke-1",
    eventType: "start",
    currentNode: "KSampler"
  });

  await plugin.services.notify.notifyEvent({
    jobId: "runtime-smoke-1",
    eventType: "done"
  });

  await new Promise((resolve) => setTimeout(resolve, 50));
  plugin.stop();
}

run().catch((error) => {
  console.error("runtime dispatcher smoke failed", error);
  process.exitCode = 1;
});
