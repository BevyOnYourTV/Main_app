import { gameManifestSchema, type GameManifest } from '@platform/sdk'

const manifests = import.meta.glob<unknown>('../../../../games/*/public/manifest.json', {
  eager: true,
  import: 'default',
})

const splashImages = import.meta.glob<string>(
  '../../../../games/*/public/**/*.{avif,gif,jpeg,jpg,png,svg,webp}',
  { eager: true, import: 'default', query: '?url&no-inline' },
)

type GameLibraryEntry = GameManifest & { splashImageUrl?: string }

export const gameLibrary: readonly GameLibraryEntry[] = Object.entries(manifests).flatMap(([path, manifest]) => {
  const result = gameManifestSchema.safeParse(manifest)
  if (!result.success) return []

  const game = result.data
  const directory = path.slice(0, path.lastIndexOf('/') + 1)
  const splashImageUrl = game.splashImage ? splashImages[directory + game.splashImage] : undefined
  return [{ ...game, splashImageUrl }]
})

export function canPlay(game: GameManifest, playerCount: number) {
  return playerCount >= game.minPlayers && playerCount <= game.maxPlayers
}

export function playerCountLabel({ minPlayers, maxPlayers }: GameManifest) {
  const count = minPlayers === maxPlayers ? minPlayers : `${minPlayers}–${maxPlayers}`
  return `${count} ${maxPlayers === 1 ? 'player' : 'players'}`
}
