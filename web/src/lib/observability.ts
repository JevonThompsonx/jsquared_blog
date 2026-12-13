// Surfaces where Sentry Session Replay is worth its runtime cost: the places a
// person is signed in and debugging a problem needs the actual UI. The public
// reading shell keeps error + tracing capture but not Replay (T6.5).
const REPLAY_PATH_PREFIXES = ["/admin", "/account", "/preview"] as const;

export function shouldEnableSessionReplay(pathname: string): boolean {
  return REPLAY_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export type SessionReplayConfig = {
  enabled: boolean;
  replaysSessionSampleRate: number;
  replaysOnErrorSampleRate: number;
};

/**
 * Replay sampling for a pathname. Public pages get 0/0 and no replay
 * integration at all, so the recorder never starts there; authenticated
 * surfaces record 10% of sessions and 100% of sessions that hit an error.
 */
export function getSessionReplayConfig(pathname: string): SessionReplayConfig {
  const enabled = shouldEnableSessionReplay(pathname);
  return {
    enabled,
    replaysSessionSampleRate: enabled ? 0.1 : 0,
    replaysOnErrorSampleRate: enabled ? 1.0 : 0,
  };
}
