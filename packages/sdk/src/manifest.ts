import { z } from 'zod'
import { CONTROLLER_COMPONENT_KINDS } from './protocol.ts'

export const MAX_PLAYERS_PER_ROOM = 8
export const MAX_GAME_DURATION_MINUTES = 120

/** Device features a game asks the phones for. */
export const GAME_PERMISSIONS = ['motion', 'vibration'] as const

/** Accessibility claims a game can make; the catalogue shows them to players. */
export const ACCESSIBILITY_FEATURES = [
  'screen-reader',
  'color-blind-safe',
  'one-handed',
  'no-time-pressure',
  'no-audio-required',
] as const

const minutesSchema = z.number().int().min(1).max(MAX_GAME_DURATION_MINUTES)

// A relative path inside the game package: no scheme, no leading slash, no "..".
const entrySchema = z
  .string()
  .regex(/^(?!\/)(?!.*\.\.)[\w./-]+$/, 'entry must be a relative path inside the game package')

export const gameManifestSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1).max(60),
    description: z.string().trim().min(1),
    splashImage: z.string()
      .regex(
        /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:avif|gif|jpe?g|png|svg|webp)$/,
        'Use a relative image path such as images/splash.webp',
      )
      .optional(),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    entry: entrySchema,
    minPlayers: z.number().int().min(1).max(MAX_PLAYERS_PER_ROOM),
    maxPlayers: z.number().int().min(1).max(MAX_PLAYERS_PER_ROOM),
    duration: z
      .object({ min: minutesSchema, max: minutesSchema })
      .refine(({ min, max }) => min <= max, {
        message: 'duration.min must not exceed duration.max',
        path: ['min'],
      }),
    controllerComponents: z.array(z.enum(CONTROLLER_COMPONENT_KINDS)).min(1),
    permissions: z.array(z.enum(GAME_PERMISSIONS)).default([]),
    accessibility: z.array(z.enum(ACCESSIBILITY_FEATURES)),
  })
  .refine(({ minPlayers, maxPlayers }) => minPlayers <= maxPlayers, {
    message: 'minPlayers must not exceed maxPlayers',
    path: ['minPlayers'],
  })
  .refine(
    ({ controllerComponents, permissions }) =>
      !controllerComponents.includes('motion') || permissions.includes('motion'),
    { message: 'the motion component needs the motion permission', path: ['permissions'] },
  )

export type GameManifest = z.infer<typeof gameManifestSchema>
export type GamePermission = (typeof GAME_PERMISSIONS)[number]
export type AccessibilityFeature = (typeof ACCESSIBILITY_FEATURES)[number]

export function parseGameManifest(input: unknown): GameManifest {
  return gameManifestSchema.parse(input)
}

export interface RejectedGame {
  /** Position of the manifest in the list given to `loadCatalogue`. */
  index: number
  /** The manifest's id when it has a readable one. */
  id?: string
  reason: string
}

export interface Catalogue {
  games: GameManifest[]
  rejected: RejectedGame[]
}

function readId(input: unknown): string | undefined {
  if (typeof input !== 'object' || input === null || !('id' in input)) return undefined
  return typeof input.id === 'string' ? input.id : undefined
}

function describeIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join('.') || 'manifest'}: ${issue.message}`)
    .join('; ')
}

/**
 * Builds the catalogue from raw manifests: valid games are kept, the others
 * are rejected with a readable reason instead of breaking the whole list.
 */
export function loadCatalogue(manifests: readonly unknown[]): Catalogue {
  const catalogue: Catalogue = { games: [], rejected: [] }
  const seen = new Set<string>()
  manifests.forEach((input, index) => {
    const id = readId(input)
    const result = gameManifestSchema.safeParse(input)
    if (!result.success) {
      catalogue.rejected.push({ index, id, reason: describeIssues(result.error) })
    } else if (seen.has(result.data.id)) {
      catalogue.rejected.push({ index, id, reason: `id: duplicate game id "${result.data.id}"` })
    } else {
      seen.add(result.data.id)
      catalogue.games.push(result.data)
    }
  })
  return catalogue
}
