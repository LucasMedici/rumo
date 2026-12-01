import { z } from 'zod'

/** "mid,senior" (query string) or ["mid", "senior"] → list; empty values are dropped. */
export const queryList = <T extends z.ZodType>(item: T, max: number) =>
  z.preprocess(
    (value) =>
      (Array.isArray(value) ? value : String(value ?? '').split(','))
        .map((entry) => String(entry).trim())
        .filter(Boolean),
    z.array(item).max(max),
  )
