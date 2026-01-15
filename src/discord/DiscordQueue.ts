interface QueueTask<T> {
  task: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: Error) => void;
}

export class DiscordUploadQueue {
  private queue: QueueTask<any>[] = [];
  private processing: boolean = false;
  private taskDelay: number;
  private maxCapacity: number;

  constructor(taskDelayMs: number = 250, maxCapacity: number = 100) {
    this.taskDelay = taskDelayMs;
    this.maxCapacity = maxCapacity;
  }

  enqueue<T>(task: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      if (this.queue.length >= this.maxCapacity) {
        reject(new Error('Upload queue is full'));
        return;
      }

      this.queue.push({ task, resolve: resolve as any, reject });
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const item = this.queue.shift();
      if (!item) continue;

      try {
        const result = await item.task();
        item.resolve(result);
      } catch (error) {
        item.reject(error instanceof Error ? error : new Error(String(error)));
      }

      if (this.queue.length > 0) {
        await new Promise(resolve => setTimeout(resolve, this.taskDelay));
      }
    }

    this.processing = false;
  }

  get length(): number {
    return this.queue.length;
  }

  get isFull(): boolean {
    return this.queue.length >= this.maxCapacity;
  }
}

export const discordUploadQueue = new DiscordUploadQueue(250, 100);
