/** Curated national / major channels shown under the "National" chip. */
export const NATIONAL_CHANNEL_IDS = new Set([
  'MegaChannel.gr',
  'AlphaTV.gr',
  'ANT1.gr',
  'SkaiTV.gr',
  'StarChannel.gr',
  'ERT1.gr',
  'OpenTV.gr',
  'ERTNews.gr',
  'ERT2.gr',
  'ERT3.gr',
  'ERTWorld.gr',
  'ERTCosmos.gr',
  'ERTSports1.gr',
  'ERTSports2.gr',
  'MakedoniaTV.gr',
  'Action24.gr',
  'OneChannel.gr',
  'KontraChannel.gr',
  'HellenicParliamentTV.gr',
  'NaftemporikiTV.gr',
  'AtticaTV.gr',
  'MadTV.gr',
  'ERTKids.gr',
]);

export function isNationalChannel(channelId: string): boolean {
  return NATIONAL_CHANNEL_IDS.has(channelId);
}

/**
 * Popularity ranking (lower index = higher priority / viewership).
 * Major nationwide broadcasters come first, followed by key regional and specialty channels.
 */
export const POPULARITY_RANK: Record<string, number> = {
  // Greek Nationwide Major Broadcasters
  'MegaChannel.gr': 1,
  'AlphaTV.gr': 2,
  'ANT1.gr': 3,
  'SkaiTV.gr': 4,
  'StarChannel.gr': 5,
  'ERT1.gr': 6,
  'OpenTV.gr': 7,
  'ERTNews.gr': 8,
  'ERT2.gr': 9,
  'ERT3.gr': 10,
  'MakedoniaTV.gr': 11,
  'Action24.gr': 12,
  'OneChannel.gr': 13,
  'KontraChannel.gr': 14,
  'HellenicParliamentTV.gr': 15,
  'NaftemporikiTV.gr': 16,
  'AtticaTV.gr': 17,
  'MadTV.gr': 18,
  'MadGreekz.gr': 19,
  'ERTKids.gr': 20,
  'MadViral.gr': 20,
  'ERTSports1.gr': 22,
  'ERTSports2.gr': 23,
  'ERTSports3.gr': 24,
  'ERTSports4.gr': 25,
  'ERTSports5.gr': 26,
  'SportFMTV2.gr': 27,
  'SportFMTV1.gr': 28,
  'MegaNews.gr': 29,

  // Cyprus Major Broadcasters
  'RIK1.cy': 30,
  'RIK2.cy': 31,
  'RIKHD.cy': 32,
  'RIKSat.cy': 33,
  'OmegaChannel.cy': 34,
  'SigmaTV.cy': 35,
  'AlphaTVCyprus.cy': 36,
  'ANT1Cyprus.cy': 37,
  'PlusTV.cy': 38,
  'CapitalTV.cy': 39,
  'ExtraTV.cy': 40,
  'VouliTV.cy': 41,

  // Popular Regional & Specialty Channels
  'KritiTV.gr': 50,
  'IonianTV.gr': 51,
  'TV100.gr': 52,
  'StarKentrikisElladas.gr': 53,
  'AlertTV.gr': 54,
  'BlueSkyTV.gr': 55,
  'BestTV.gr': 56,
  'VerginaTV.gr': 57,
  'AcheloosTV.gr': 58,
  '4E.gr': 59,
  'EpirusTV1.gr': 60,
  'ThrakiNetTV.gr': 61,
  'LepantoTV.gr': 62,
  'NeaTV.gr': 63,
  'MesogeiosTV.gr': 64,
  'KosTV.gr': 65,
  'SyrosTV1.gr': 66,
  'StartTV.gr': 67,
  'TRT.gr': 68,
  'CenterTV.gr': 69,
  'TopChannel.gr': 70,
  'PellaTV.gr': 71,
  'NotioiTV.gr': 72,
  'Telekriti.gr': 73,
  'TVCreta.gr': 74,
  'NetmaxTV.gr': 75,
  'PanikTV.gr': 76,
  'PlayTV.gr': 77,
  'GroovyTV.gr': 78,
  'GnomiTV.gr': 79,
};

export function getChannelPopularity(channelId: string): number {
  return POPULARITY_RANK[channelId] ?? 999;
}
