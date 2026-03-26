import { NotifyAdapter, NotifyAdapterSendInput } from "./notify-adapter.js";

export interface RuntimeDispatchInput {
  channel: string;
  target: string;
  message: string;
  silent?: boolean;
}

export type RuntimeMessageDispatcher = (input: RuntimeDispatchInput) => Promise<void>;

export class OpenClawNotifyAdapter implements NotifyAdapter {
  constructor(
    private readonly dispatcher: RuntimeMessageDispatcher,
    private readonly defaults: { silent?: boolean } = {}
  ) {}

  async send(input: NotifyAdapterSendInput): Promise<void> {
    await this.dispatcher({
      channel: input.channel,
      target: input.target,
      message: input.message,
      silent: this.defaults.silent
    });
  }
}
