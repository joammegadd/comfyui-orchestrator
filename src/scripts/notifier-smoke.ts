import { NotifyService } from "../services/notify-service.js";
import { StdoutMockNotifyAdapter } from "../services/notify-adapter.js";

async function run() {
  const notify = new NotifyService(
    {
      enabled: true,
      mode: "milestones",
      channel: "stdout",
      target: "local-test",
      milestones: [25, 50, 75, 100],
      minIntervalMs: 50,
      includeNodeName: true,
      finalizeDebounceMs: 1000,
      queueMode: false
    },
    new StdoutMockNotifyAdapter()
  );

  await notify.notifyEvent({ jobId: "job-demo-1", eventType: "start", currentNode: "KSampler" });
  await notify.notifyEvent({ jobId: "job-demo-1", eventType: "progress", progress: 10, milestone: 10, currentNode: "KSampler" });
  await notify.notifyEvent({ jobId: "job-demo-1", eventType: "progress", progress: 25, milestone: 25, currentNode: "KSampler" });
  await notify.notifyEvent({ jobId: "job-demo-1", eventType: "progress", progress: 50, milestone: 50, currentNode: "KSampler" });
  await notify.notifyEvent({ jobId: "job-demo-1", eventType: "done", progress: 100, milestone: 100 });

  await new Promise((resolve) => setTimeout(resolve, 300));
  notify.stop();
}

run().catch((err) => {
  console.error("smoke notifier failed", err);
  process.exitCode = 1;
});
