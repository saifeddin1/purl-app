/** What the app sent in a save whose answer never came back. */
export type Sent = { rev: number; json: string; n: number }
/**
 * After a save is refused as stale, says whether the newer copy is our own unanswered save.
 * Then that save landed, and replaying its changes again would count them twice.
 */
export const landed = (sent: Sent | null, server: { rev: number; data: unknown }) => !!sent && server.rev === sent.rev + 1 && JSON.stringify(server.data) === sent.json
