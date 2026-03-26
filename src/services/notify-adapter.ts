export interface NotifyAdapterSendInput {
  channel: string;
  target: string;
  message: string;
  jobId?: string;
  level?: "info" | "warn" | "error";
}

export interface NotifyAdapter {
  send(input: NotifyAdapterSendInput): Promise<void>;
}

export class LoggerNotifyAdapter implements NotifyAdapter {
  constructor(private readonly logger: Pick<Console, "info" | "warn" | "error"> = console) {}

  async send(input: NotifyAdapterSendInput): Promise<void> {
    const line = `[notify:${input.level ?? "info"}] [${input.channel}:${input.target || "n/a"}] ${input.message}${
      input.jobId ? ` (job=${input.jobId})` : ""
    }`;

    if (input.level === "error") this.logger.error(line);
    else if (input.level === "warn") this.logger.warn(line);
    else this.logger.info(line);
  }
}

export class StdoutMockNotifyAdapter extends LoggerNotifyAdapter {}
