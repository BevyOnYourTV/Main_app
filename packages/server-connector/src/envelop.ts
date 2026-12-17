export type Envelope<T> = {
  v: 0.2
  timestamp: number
  payload: T
}

export function createEnvelope<T>(payload: T): Envelope<T> {
  return {
    v: 0.2,
    timestamp: Date.now(),
    payload,
  }
}