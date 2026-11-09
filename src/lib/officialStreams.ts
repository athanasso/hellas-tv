/**
 * Official live playback overrides from each network's public live page.
 * Prefer embeds of the broadcaster's own player when no public HLS exists.
 */

export type PlaybackKind = 'hls' | 'embed';

export type OfficialPlayback = {
  kind: PlaybackKind;
  /** HLS/DASH URL or embeddable player URL */
  url: string;
  referrer?: string;
  label?: string;
};

const ERTFLIX = {
  ert1: 'https://www.ertflix.gr/epg/channel/ept-1-live',
  ert2: 'https://www.ertflix.gr/epg/channel/ept-2-live',
  ert3: 'https://www.ertflix.gr/epg/channel/ept-3-live',
  news: 'https://www.ertflix.gr/epg/channel/ept-news-live',
  world: 'https://www.ertflix.gr/epg/channel/ept-world-live',
  sports: 'https://www.ertflix.gr/epg/channel/ert-sports-1-live',
  live: 'https://www.ertflix.gr/live',
} as const;

/** Channel-id keyed overrides from iptv-org IDs */
export const OFFICIAL_PLAYBACK: Record<string, OfficialPlayback> = {
  // https://www.megatv.com/live → Vindral dedicated live player
  'MegaChannel.gr': {
    kind: 'embed',
    url: 'https://player.vindral.com/?core.channelId=alteregomedia_megatv1_ci_6cc490c7-e5c6-486b-acf0-9bb9c20fa670&core.minBufferTime=2000&player.aspectRatio=16:9',
    referrer: 'https://www.megatv.com/live',
    label: 'Mega official live',
  },

  // SPORT FM TV official OTT live players (https://www.sportfmtv.gr)
  'SportFMTV1.gr': {
    kind: 'embed',
    url: 'https://www.sportfmtv.gr/app-player/sport-fm-linear-channel-1',
    referrer: 'https://www.sportfmtv.gr/',
    label: 'SPORT FM TV 1 live',
  },
  'SportFMTV2.gr': {
    kind: 'embed',
    url: 'https://www.sportfmtv.gr/app-player/sport-fm-linear-channel-2',
    referrer: 'https://www.sportfmtv.gr/',
    label: 'SPORT FM TV 2 Basketball live',
  },

  // ERT official direct HLS streams (Broadpeak CDN)
  'ERT1.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT1/default/index.m3u8',
    label: 'ERT 1 HD live',
  },
  'ERT2.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT2/default/index.m3u8',
    label: 'ERT 2 HD live',
  },
  'ERT3.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT3/default/index.m3u8',
    label: 'ERT 3 HD live',
  },
  'ERTNews.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTNews/default/index.m3u8',
    label: 'ERT News HD live',
  },
  'ERTWorld.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTCosmos/default/index.m3u8',
    label: 'ERT World live',
  },
  'ERTCosmos.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTCosmos/default/index.m3u8',
    label: 'ERT Cosmos live',
  },
  'ERTSports.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports1/default/index.m3u8',
    label: 'ERT Sports live',
  },
  'ERTSports1.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports1/default/index.m3u8',
    label: 'ERT Sports 1 live',
  },
  'ERTSports2.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports2/default/index.m3u8',
    label: 'ERT Sports 2 live',
  },
  'ERTSports3.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports3/default/index.m3u8',
    label: 'ERT Sports 3 live',
  },
  'ERTSports4.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports4/default/index.m3u8',
    label: 'ERT Sports 4 live',
  },
  'ERTSports5.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports5/default/index.m3u8',
    label: 'ERT Sports 5 live',
  },
  'ERTKids.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTKids/default/index.m3u8',
    label: 'ERT Kids live',
  },
  'HellenicParliamentTV.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/VOULITV/default/index.m3u8',
    label: 'Vouli TV live',
  },

  // Star TV official direct HLS stream
  'StarChannel.gr': {
    kind: 'hls',
    url: 'https://livestar.siliconweb.com/media/star4/star4.m3u8',
    label: 'Star HD live',
  },

  // Open TV official direct HLS stream
  'OpenTV.gr': {
    kind: 'hls',
    url: 'https://liveopen.siliconweb.com/openTvLive/liveopen/chunks.m3u8',
    label: 'Open TV HD live',
  },

  // ANT1 official direct HLS stream
  'ANT1.gr': {
    kind: 'hls',
    url: 'https://mcdn.antennaplus.gr/live/media0/Ant1/HLS/Ant1.m3u8',
    label: 'ANT1 HD live',
  },

  // Alpha TV official direct HLS stream
  'AlphaTV.gr': {
    kind: 'hls',
    url: 'https://alphatvlive2.siliconweb.com/alphatvlive/live_abr/playlist.m3u8',
    label: 'Alpha HD live',
  },

  // SKAI official direct HLS stream
  'SkaiTV.gr': {
    kind: 'hls',
    url: 'https://skai-live.siliconweb.com/media/cambria4/index.m3u8',
    label: 'SKAI HD live',
  },

  // Makedonia TV (MAK TV) official direct HLS stream
  'MakedoniaTV.gr': {
    kind: 'hls',
    url: 'https://mcdn.antennaplus.gr/live/media0/MAK/HLS/MAK.m3u8',
    label: 'MAK TV live',
  },

  // Action 24 official direct HLS stream
  'Action24.gr': {
    kind: 'hls',
    url: 'https://actionlive.siliconweb.com/actionabr/actiontv/playlist.m3u8',
    label: 'Action 24 live',
  },

  // One Channel official direct HLS stream
  'OneChannel.gr': {
    kind: 'hls',
    url: 'https://onechannel.siliconweb.com/one/live_abr/playlist_dvr.m3u8',
    label: 'One Channel live',
  },

  // Kontra Channel official direct HLS stream
  'KontraChannel.gr': {
    kind: 'hls',
    url: 'https://kontralive.siliconweb.com/live/kontratv/playlist.m3u8',
    label: 'Kontra Channel live',
  },

  // Sigma TV official direct HLS stream
  'SigmaTV.cy': {
    kind: 'hls',
    url: 'https://sl2.sigmatv.com/hls/live.m3u8',
    label: 'Sigma TV live',
  },

  // 4E TV official direct HLS stream
  '4E.gr': {
    kind: 'hls',
    url: 'http://eu2.tv4e.gr:1935/live/myStream.sdp/playlist.m3u8',
    label: '4E live',
  },

  // RIK Sat official direct HLS stream
  'RIKSat.cy': {
    kind: 'hls',
    url: 'https://l3.cloudskep.com/cybcsat/abr/playlist.m3u8',
    label: 'RIK Sat live',
  },

  // Alert TV official direct HLS stream
  'AlertTV.gr': {
    kind: 'hls',
    url: 'https://itv.streams.ovh/ALEERT/ALEERT/playlist.m3u8',
    label: 'Alert TV live',
  },

  // DELTA TV official direct HLS stream
  'DELTATV.gr': {
    kind: 'hls',
    url: 'http://81.171.10.42:1935/liveD/DStream.sdp/chunklist_w819085920.m3u8',
    label: 'DELTA TV live',
  },

  // Center TV official direct HLS stream
  'CenterTV.gr': {
    kind: 'hls',
    url: 'https://eu1.streams.gr:8081/centertv/index.m3u8',
    label: 'Center TV live',
  },

  // Lychnos TV official direct HLS stream
  'LychnosTV.gr': {
    kind: 'hls',
    url: 'https://thor.mental-media.gr:19360/imp/imp.m3u8',
    label: 'Lychnos TV live',
  },

  // Mega News 24/7 digital live stream
  'MegaNews.gr': {
    kind: 'hls',
    url: 'https://c98db5952cb54b358365984178fb898a.msvdn.net/live/S99841657/NU0xOarAMJ5X/playlist.m3u8',
    label: 'Mega News live',
  },

  // Naftemporiki TV (Broadpeak / Telmaco)
  'NaftemporikiTV.gr': {
    kind: 'hls',
    url: 'https://telmaco.ascdn.broadpeak.io/nafteboriki/default/index.m3u8',
    referrer: 'https://www.naftemporiki.gr/ntv/',
    label: 'Naftemporiki TV live',
  },

  // Cyprus majors
  'RIK1.cy': {
    kind: 'hls',
    url: 'https://l6.cloudskep.com/rikct/rik1/playlist.m3u8',
    referrer: 'https://tv.rik.cy/live-tv/rik-1/',
    label: 'RIK 1 live',
  },
  'RIK2.cy': {
    kind: 'hls',
    url: 'https://l6.cloudskep.com/rikct/rik2/playlist.m3u8',
    referrer: 'https://tv.rik.cy/live-tv/rik-2/',
    label: 'RIK 2 live',
  },
  'RIKHD.cy': {
    kind: 'hls',
    url: 'https://l6.cloudskep.com/rikct/rikhd/playlist.m3u8',
    referrer: 'https://tv.rik.cy/live-tv/rik-hd/',
    label: 'RIK HD live',
  },
  'OmegaChannel.cy': {
    kind: 'hls',
    url: 'https://l1.cloudskep.com/omegatv/omcy/playlist.m3u8',
    referrer: 'https://omegatv.com.cy/live/',
    label: 'Omega Channel live',
  },
  'ANT1Cyprus.cy': {
    kind: 'hls',
    url: 'https://l2.cloudskep.com/ant1cm2/abr/playlist.m3u8',
    referrer: 'https://www.ant1live.com/live-stream',
    label: 'ANT1 Cyprus live',
  },
  // Tokenized HLS scraped at watch-time from alphacyprus.com.cy/live
  'AlphaTVCyprus.cy': {
    kind: 'embed',
    url: 'https://www.alphacyprus.com.cy/live',
    referrer: 'https://www.alphacyprus.com.cy/live',
    label: 'Alpha Cyprus live',
  },

  // Nationals without a stable public HLS — website / player embeds
  'AtticaTV.gr': {
    kind: 'embed',
    url: 'https://www.atticatv.gr/',
    referrer: 'https://www.atticatv.gr/',
    label: 'Attica TV live',
  },
  'MadTV.gr': {
    kind: 'embed',
    url: 'https://player.kick.com/madtvgreece',
    referrer: 'https://www.mad.gr/madtv/',
    label: 'Mad TV live',
  },

  // Popular regional / specialty
  'BlueSkyTV.gr': {
    kind: 'hls',
    url: 'https://cdn5.smart-tv-data.com/bluesky/bluesky-live/playlist.m3u8',
    referrer: 'https://blueskytv.gr/live-tv/',
    label: 'Blue Sky TV live',
  },
  'KritiTV.gr': {
    kind: 'hls',
    url: 'https://cretetvlive.siliconweb.com/cretetv/liveabr/playlist.m3u8',
    label: 'Kriti TV / Crete TV live',
  },
  'IonianTV.gr': {
    kind: 'hls',
    url: 'https://stream.ioniantv.gr/ionian/live_abr/playlist.m3u8',
    referrer: 'https://ioniantv.gr/live/',
    label: 'Ionian TV live',
  },
  'TV100.gr': {
    kind: 'hls',
    url: 'https://gwebstream.net/hls/master.m3u8',
    label: 'TV 100 live',
  },
  'StarKentrikisElladas.gr': {
    kind: 'hls',
    url: 'https://telmaco-cdn.akamaized.net/starcgr/default/index.m3u8',
    label: 'Star Kentrikis Elladas live',
  },
  'BestTV.gr': {
    kind: 'hls',
    url: 'https://push-int.siliconweb.com/bestTV/stream/playlist.m3u8',
    label: 'Best TV live',
  },
  'VerginaTV.gr': {
    kind: 'hls',
    url: 'https://verginanews.gr:8443/hls_live/stream1.m3u8',
    label: 'Vergina TV live',
  },
  'AcheloosTV.gr': {
    kind: 'hls',
    url: 'https://acheloostv.streamings.gr/live/stream/index.m3u8',
    label: 'Acheloos TV live',
  },
  'LepantoTV.gr': {
    kind: 'hls',
    url: 'https://fr.crystalweb.net:1936/lepantotv/lepantotv/playlist.m3u8',
    label: 'Lepanto TV live',
  },
  'NeaTV.gr': {
    kind: 'hls',
    url: 'https://live.neatv.gr:8888/hls/neatv.m3u8',
    label: 'Nea TV live',
  },
  'PanikTV.gr': {
    kind: 'hls',
    url: 'https://livetv.streams.ovh:1936/paniktv/paniktv/playlist.m3u8',
    label: 'Panik TV live',
  },
  'EcclesiaTV.gr': {
    kind: 'hls',
    url: 'https://liveopen.siliconweb.com/openTvLive/openEcclessia/playlist.m3u8',
    label: 'Ecclesia TV live',
  },
  'ZouglaTV.gr': {
    kind: 'hls',
    url: 'https://zouglacam-mdc-secure.akamaized.net/zouglalive/backup/playlist.m3u8',
    label: 'Zougla TV live',
  },
  'TopChannel.gr': {
    kind: 'hls',
    url: 'https://fr.crystalweb.net:1936/topchannel/topchannel/playlist.m3u8',
    label: 'Top Channel live',
  },
  'PellaTV.gr': {
    kind: 'hls',
    url: 'https://video.streams.ovh:1936/pellatv/pellatv/master.m3u8',
    label: 'Pella TV live',
  },
  'GnomiTV.gr': {
    kind: 'hls',
    url: 'https://live.streams.ovh:8081/gnomitv/index.m3u8',
    label: 'Gnomi TV live',
  },
  'GroovyTV.gr': {
    kind: 'hls',
    url: 'http://web.onair-radio.eu:1935/groovytv/groovytv/playlist.m3u8',
    label: 'Groovy TV live',
  },
  'PlayTV.gr': {
    kind: 'hls',
    url: 'http://web.onair-radio.eu:1935/Alpha-Host/Alpha-Host/playlist.m3u8',
    label: 'Play TV live',
  },
  'NetmaxTV.gr': {
    kind: 'hls',
    url: 'https://es1.crystalweb.net:1936/netmaxtv/netmaxtv/playlist.m3u8',
    label: 'Netmax TV live',
  },
  'SyrosTV1.gr': {
    kind: 'hls',
    url: 'https://eco.streams.ovh:1936/syrostv1/syrostv1/playlist.m3u8',
    label: 'Syros TV 1 live',
  },
  'TRT.gr': {
    kind: 'hls',
    url: 'https://av.hellasnet.tv/rst/trt/main_stream.m3u8',
    label: 'TRT live',
  },
  'NotioiTV.gr': {
    kind: 'hls',
    url: 'https://srv.streamserver.gr:3451/stream/play.m3u8',
    label: 'Notioi TV live',
  },
  'TVCreta.gr': {
    kind: 'hls',
    url: 'https://live.streams.ovh/tvcreta/tvcreta/playlist.m3u8',
    label: 'TV Creta live',
  },
  'KosTV.gr': {
    kind: 'hls',
    url: 'https://eu1.streams.gr:8081/kostv/index.m3u8',
    label: 'Kos TV live',
  },

  // High TV (Thessaloniki) - live.streams.ovh CDN
  'HighTV.gr': {
    kind: 'hls',
    url: 'https://live.streams.ovh:443/hightv/hightv/playlist.m3u8',
    label: 'High TV live',
  },

  // Samiaki TV (Kefalonia) - cast-control CDN
  'SamiakiTV.gr': {
    kind: 'hls',
    url: 'https://live.cast-control.eu:443/samiaki/samiaki/playlist.m3u8',
    label: 'Samiaki TV live',
  },

  // Corfu Channel - itv.streams.ovh CDN
  'CorfuChannel.gr': {
    kind: 'hls',
    url: 'https://itv.streams.ovh:1936/corfuchannel/corfuchannel/playlist.m3u8',
    label: 'Corfu Channel live',
  },

  // TV Rodopi (Komotini) - crystalweb CDN
  'TVRodopi.gr': {
    kind: 'hls',
    url: 'https://fr.crystalweb.net:1936/tvrodopi/tvrodopi/playlist.m3u8',
    label: 'TV Rodopi live',
  },

  // Euronews Greek
  'EuronewsGreek.fr': {
    kind: 'hls',
    url: 'https://cdn-euronews.akamaized.net/live/eds/euronews-el/25068/index.m3u8',
    label: 'Euronews Greek live',
  },

  // Euronews English
  'EuronewsEnglish.fr': {
    kind: 'hls',
    url: 'https://cdn-euronews.akamaized.net/live/eds/euronews-en/25002/index.m3u8',
    label: 'Euronews English live',
  },

  // DW (Deutsche Welle)
  'DW.de': {
    kind: 'hls',
    url: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8',
    label: 'DW live',
  },

  // TV5 Monde Europe (via ERT Broadpeak feed)
  'TV5MondeEurope.fr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/TV5/default/index.m3u8',
    label: 'TV5 Monde live',
  },

  // BBC News
  'BBCNews.uk': {
    kind: 'hls',
    url: 'https://vs-hls-push-ww-live.akamaized.net/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/t=3840/v=pv14/b=5070016/main.m3u8',
    label: 'BBC News live',
  },

  // Montreal Greek TV (Canada diaspora)
  'MontrealGreekTV.ca': {
    kind: 'hls',
    url: 'http://live.greektv.ca/hls1/greektv.m3u8',
    label: 'Montreal Greek TV live',
  },

  // Moonbug Kids
  'MoonbugKids.uk': {
    kind: 'hls',
    url: 'https://moonbug-rokuus.amagi.tv/playlist.m3u8',
    label: 'Moonbug Kids live',
  },

  // Mr Bean Animated
  'MrBeanAnimated.uk': {
    kind: 'hls',
    url: 'https://amg00627-amg00627c28-rakuten-uk-3984.playouts.now.amagi.tv/playlist/amg00627-banijayfast-mrbeanukcc-rakutenuk/playlist.m3u8',
    label: 'Mr Bean live',
  },

  // TRT Çocuk
  'TRTCocuk.tr': {
    kind: 'hls',
    url: 'https://tv-trtcocuk.medya.trt.com.tr/master.m3u8',
    label: 'TRT Çocuk live',
  },

  // Afarin TV
  'AfarinTV.iq': {
    kind: 'hls',
    url: 'https://65f16f0fdfc51.streamlock.net/afarinTV/livestream/playlist.m3u8',
    label: 'Afarin TV live',
  },

  // Kiss TV
  'KissKissTV.it': {
    kind: 'hls',
    url: 'https://58f12ffd2447a.streamlock.net/KKMulti/livestream/playlist.m3u8',
    label: 'Kiss TV live',
  },
};

export function getOfficialPlayback(channelId: string): OfficialPlayback | null {
  return OFFICIAL_PLAYBACK[channelId] ?? null;
}

export function vindralEmbedUrl(channelId: string): string {
  return `https://player.vindral.com/?core.channelId=${encodeURIComponent(
    channelId,
  )}&core.minBufferTime=2000&player.aspectRatio=16:9`;
}
