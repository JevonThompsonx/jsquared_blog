// Surfaces where Sentry Session Replay is worth its runtime cost: the places a
// person is signed in and debugging a problem needs the actual UI. The public
// reading shell keeps error + tracing capture but not Replay (T6.5).
const REPLAY_PATH_PREFIXES = ["/admin", "/account", "/preview"] as const;

export function shouldEnableSessionReplay(pathname: string): boolean {
  return REPLAY_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}
