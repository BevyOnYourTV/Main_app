export * from './accessibility.ts'
export { createControllerSdk, type ControllerSdk } from './controller.ts'
export { createEmitter, type Emitter } from './emitter.ts'
export { vibrate, type VibrationHost } from './haptics.ts'
export {
  ACCESSIBILITY_FEATURES,
  GAME_PERMISSIONS,
  gameManifestSchema,
  loadCatalogue,
  MAX_GAME_DURATION_MINUTES,
  MAX_PLAYERS_PER_ROOM,
  parseGameManifest,
  type AccessibilityFeature,
  type Catalogue,
  type GameManifest,
  type GamePermission,
  type RejectedGame,
} from './manifest.ts'
export {
  MOTION_FULL_TILT_DEGREES,
  MOTION_MAX_RATE_HZ,
  requestMotionPermission,
  startMotionInput,
  tiltFrom,
  type MotionEnvironment,
  type MotionInput,
  type MotionInputOptions,
  type MotionPermission,
  type OrientationReading,
  type OrientationSource,
  type Tilt,
} from './motion.ts'
export * from './protocol.ts'
export {
  createScreenSdk,
  type ControllerTarget,
  type PlayerAction,
  type ProtocolErrorHandler,
  type ScreenSdk,
  type SdkOptions,
} from './screen.ts'
export {
  createMemoryTransportPair,
  type Transport,
  type Unsubscribe,
} from './transport.ts'
export {
  createWindowTransport,
  type MessageHost,
  type MessageTarget,
} from './windowTransport.ts'
export {
  validateAction,
  type ActionValidator,
  type ValidationResult,
} from './validation.ts'
