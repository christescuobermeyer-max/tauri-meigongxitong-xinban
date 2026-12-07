/**
 * 动图制作的全局排队器：本机同一时间只做一张动图，多个店铺按点击顺序轮流制作。
 * 编码动图很吃 CPU，并发做会让电脑卡顿（用户 2026-12-07 要求）。
 */
export interface AnimationQueueState {
  /** 正在制作的店铺 key */
  running: string | null;
  /** 排队等待的店铺 key，按先后顺序 */
  waiting: string[];
}

export interface AnimationQueueTicket<T> {
  /** 轮到并执行完成后 resolve；排队时被取消则 resolve 为 null，不执行任务 */
  promise: Promise<T | null>;
  /** 排队中取消：立即让出位置。已经开始的任务不受影响，要用任务自己的取消方法 */
  drop: () => void;
}

export interface AnimationQueue {
  run<T>(key: string, job: () => Promise<T>): AnimationQueueTicket<T>;
}

interface Ticket { key: string; dropped: boolean }

export const IDLE_QUEUE: AnimationQueueState = { running: null, waiting: [] };

export function createAnimationQueue(onChange: (state: AnimationQueueState) => void): AnimationQueue {
  let tail: Promise<unknown> = Promise.resolve();
  let running: Ticket | null = null;
  const waiting: Ticket[] = [];
  const emit = () => onChange({ running: running?.key ?? null, waiting: waiting.map((ticket) => ticket.key) });
  const leave = (ticket: Ticket) => {
    const index = waiting.indexOf(ticket);
    if (index >= 0) waiting.splice(index, 1);
  };

  function run<T>(key: string, job: () => Promise<T>): AnimationQueueTicket<T> {
    const ticket: Ticket = { key, dropped: false };
    waiting.push(ticket);
    emit();
    const promise = tail.then(async () => {
      leave(ticket);
      if (ticket.dropped) return null;
      running = ticket;
      emit();
      try {
        return await job();
      } finally {
        running = null;
        emit();
      }
    });
    // 上一个任务失败也要继续轮到下一个
    tail = promise.then(() => undefined, () => undefined);
    return {
      promise,
      drop: () => {
        if (running === ticket || ticket.dropped) return;
        ticket.dropped = true;
        leave(ticket);
        emit();
      },
    };
  }

  return { run };
}

/** 排在这个店铺前面的任务数（含正在制作的）；不在排队时返回 -1。 */
export function queuedAhead(state: AnimationQueueState, key: string) {
  const index = state.waiting.indexOf(key);
  if (index < 0) return -1;
  return index + (state.running ? 1 : 0);
}
