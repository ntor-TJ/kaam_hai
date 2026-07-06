import { EventEmitter } from "node:events";

import { logger } from "./logger";

/**
 * Minimal in-process domain event bus. This is the seam for future
 * microservice extraction: today handlers run in-process; later this becomes a
 * Redis Streams / NATS publisher with the same emit() call sites unchanged.
 */
export interface DomainEvents {
  WorkerHired: { jobId: string; workerId: string; contractorId: string };
  ApplicationCreated: { jobId: string; workerId: string };
  AttendanceMarked: {
    jobId: string;
    workerId: string;
    workDate: string;
    status: string;
  };
  MessageSent: {
    conversationId: string;
    fromUserId: string;
    toUserId: string;
    preview: string;
  };
}

const emitter = new EventEmitter();

/**
 * Optional external publisher — the extraction seam. Today unset (handlers run
 * in-process). To extract Notifications/Matching into their own service, register
 * a Redis Streams publisher here (emit → XADD `events:<name>`); the extracted
 * service consumes the stream. Emit call sites never change.
 */
export type EventPublisher = <K extends keyof DomainEvents>(
  event: K,
  payload: DomainEvents[K],
) => void;

let externalPublisher: EventPublisher | null = null;

export function setExternalPublisher(publisher: EventPublisher | null): void {
  externalPublisher = publisher;
}

export function emit<K extends keyof DomainEvents>(
  event: K,
  payload: DomainEvents[K],
): void {
  logger.info({ event, payload }, "domain event");
  emitter.emit(event, payload);
  externalPublisher?.(event, payload);
}

export function on<K extends keyof DomainEvents>(
  event: K,
  handler: (payload: DomainEvents[K]) => void,
): void {
  emitter.on(event, handler);
}
