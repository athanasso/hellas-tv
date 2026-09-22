/** Curated national / major channels shown under the "National" chip. */
export const NATIONAL_CHANNEL_IDS = new Set([
  'ERT1.gr',
  'ERT2.gr',
  'ERT3.gr',
  'ERTNews.gr',
  'ERTWorld.gr',
  'ERTSports.gr',
  'MegaChannel.gr',
  'ANT1.gr',
  'AlphaTV.gr',
  'StarChannel.gr',
  'OpenTV.gr',
  'SkaiTV.gr',
  'MadTV.gr',
  'MakedoniaTV.gr',
  'Action24.gr',
  'OneChannel.gr',
]);

export function isNationalChannel(channelId: string): boolean {
  return NATIONAL_CHANNEL_IDS.has(channelId);
}
