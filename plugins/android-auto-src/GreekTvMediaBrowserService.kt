package com.athanasso.hellascyprustvradio.car

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.support.v4.media.MediaBrowserCompat.MediaItem
import android.support.v4.media.MediaDescriptionCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.media.MediaBrowserServiceCompat

class GreekTvMediaBrowserService : MediaBrowserServiceCompat(), CarAudioPlayer.PlaybackStateListener {

    companion object {
        const val ROOT_ID = "__HELLAS_TV_ROOT__"
        const val CAT_FAVORITES = "cat_favorites"
        const val CAT_RADIO_GR = "cat_radio_gr"
        const val CAT_TV_AUDIO = "cat_tv_audio"
        const val CAT_RADIO_CY = "cat_radio_cy"
        private const val NOTIFICATION_ID = 2026
        private const val CHANNEL_ID = "greek_tv_car_audio"
    }

    private lateinit var mediaSession: MediaSessionCompat

    override fun onCreate() {
        super.onCreate()
        CarRepository.refreshPreferences(applicationContext)

        mediaSession = CarAudioPlayer.getMediaSession(applicationContext)
        sessionToken = mediaSession.sessionToken

        mediaSession.setCallback(object : MediaSessionCompat.Callback() {
            override fun onPlay() {
                val current = CarAudioPlayer.getCurrentStation()
                if (current != null) {
                    CarAudioPlayer.resume()
                } else {
                    val first = CarRepository.getGreekRadios(applicationContext).firstOrNull()
                    if (first != null) CarAudioPlayer.play(applicationContext, first)
                }
            }

            override fun onPlayFromMediaId(mediaId: String?, extras: Bundle?) {
                if (mediaId == null) return
                val allStations = getAllPlayableStations()
                val station = allStations.find { it.id == mediaId }
                if (station != null) {
                    CarAudioPlayer.play(applicationContext, station)
                }
            }

            override fun onPause() {
                CarAudioPlayer.pause()
            }

            override fun onStop() {
                CarAudioPlayer.stop()
            }

            override fun onSkipToNext() {
                playNextStation()
            }

            override fun onSkipToPrevious() {
                playPreviousStation()
            }
        })

        CarAudioPlayer.addListener(this)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val current = CarAudioPlayer.getCurrentStation()
        if (current != null) {
            updateNotification(current, CarAudioPlayer.isPlaying())
        }
        return START_STICKY
    }

    private fun getAllPlayableStations(): List<CarStation> {
        val list = mutableListOf<CarStation>()
        list.addAll(CarRepository.getGreekRadios(applicationContext))
        list.addAll(CarRepository.getTvAudioChannels(applicationContext))
        list.addAll(CarRepository.getCyprusRadios(applicationContext))
        return list
    }

    override fun onGetRoot(
        clientPackageName: String,
        clientUid: Int,
        rootHints: Bundle?
    ): BrowserRoot {
        return BrowserRoot(ROOT_ID, null)
    }

    override fun onLoadChildren(
        parentId: String,
        result: Result<MutableList<MediaItem>>
    ) {
        val items = mutableListOf<MediaItem>()
        when (parentId) {
            ROOT_ID -> {
                val loc = CarRepository.getLocale(this)
                items.add(createBrowsableItem(CAT_FAVORITES, CarI18n.favoritesTitle(loc), "⭐"))
                items.add(createBrowsableItem(CAT_RADIO_GR, CarI18n.greekRadiosTitle(loc), "📻"))
                items.add(createBrowsableItem(CAT_TV_AUDIO, CarI18n.tvAudioTitle(loc), "📺"))
                items.add(createBrowsableItem(CAT_RADIO_CY, CarI18n.cyprusRadiosTitle(loc), "🇨🇾"))
            }
            CAT_FAVORITES -> {
                val favs = CarRepository.getFavorites(applicationContext)
                for (st in favs) {
                    items.add(createPlayableItem(st))
                }
            }
            CAT_RADIO_GR -> {
                val stations = CarRepository.getGreekRadios(applicationContext)
                for (st in stations) {
                    items.add(createPlayableItem(st))
                }
            }
            CAT_TV_AUDIO -> {
                val tvStreams = CarRepository.getTvAudioChannels(applicationContext)
                for (st in tvStreams) {
                    items.add(createPlayableItem(st))
                }
            }
            CAT_RADIO_CY -> {
                val cyStations = CarRepository.getCyprusRadios(applicationContext)
                for (st in cyStations) {
                    items.add(createPlayableItem(st))
                }
            }
        }
        result.sendResult(items)
    }

    private fun createBrowsableItem(id: String, title: String, subtitle: String): MediaItem {
        val desc = MediaDescriptionCompat.Builder()
            .setMediaId(id)
            .setTitle(title)
            .setSubtitle(subtitle)
            .build()
        return MediaItem(desc, MediaItem.FLAG_BROWSABLE)
    }

    private fun createPlayableItem(station: CarStation): MediaItem {
        val builder = MediaDescriptionCompat.Builder()
            .setMediaId(station.id)
            .setTitle(station.name)
            .setSubtitle(station.subtitle)
        if (!station.favicon.isNullOrEmpty()) {
            builder.setIconUri(Uri.parse(station.favicon))
        }
        return MediaItem(builder.build(), MediaItem.FLAG_PLAYABLE)
    }

    private fun playNextStation() {
        val all = getAllPlayableStations()
        if (all.isEmpty()) return
        val current = CarAudioPlayer.getCurrentStation()
        val currentIndex = all.indexOfFirst { it.id == current?.id }
        val nextIndex = if (currentIndex in 0 until all.size - 1) currentIndex + 1 else 0
        CarAudioPlayer.play(applicationContext, all[nextIndex])
    }

    private fun playPreviousStation() {
        val all = getAllPlayableStations()
        if (all.isEmpty()) return
        val current = CarAudioPlayer.getCurrentStation()
        val currentIndex = all.indexOfFirst { it.id == current?.id }
        val prevIndex = if (currentIndex > 0) currentIndex - 1 else all.size - 1
        CarAudioPlayer.play(applicationContext, all[prevIndex])
    }

    override fun onPlaybackStateChanged(state: CarAudioPlayer.State, station: CarStation?) {
        when (state) {
            CarAudioPlayer.State.PLAYING,
            CarAudioPlayer.State.CONNECTING -> {
                if (station != null) {
                    updateNotification(station, state == CarAudioPlayer.State.PLAYING)
                }
            }
            CarAudioPlayer.State.PAUSED -> {
                if (station != null) {
                    updateNotification(station, false)
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    stopForeground(STOP_FOREGROUND_DETACH)
                } else {
                    @Suppress("DEPRECATION")
                    stopForeground(false)
                }
            }
            CarAudioPlayer.State.STOPPED,
            CarAudioPlayer.State.ERROR -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    stopForeground(STOP_FOREGROUND_REMOVE)
                } else {
                    @Suppress("DEPRECATION")
                    stopForeground(true)
                }
            }
        }
    }

    private fun updateNotification(station: CarStation, isPlaying: Boolean) {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val chan = NotificationChannel(
                CHANNEL_ID,
                "Hellas TV Car Audio",
                NotificationManager.IMPORTANCE_LOW
            )
            nm.createNotificationChannel(chan)
        }

        val playPauseAction = if (isPlaying) {
            NotificationCompat.Action.Builder(
                android.R.drawable.ic_media_pause,
                "Pause",
                androidx.media.session.MediaButtonReceiver.buildMediaButtonPendingIntent(
                    this,
                    PlaybackStateCompat.ACTION_PAUSE
                )
            ).build()
        } else {
            NotificationCompat.Action.Builder(
                android.R.drawable.ic_media_play,
                "Play",
                androidx.media.session.MediaButtonReceiver.buildMediaButtonPendingIntent(
                    this,
                    PlaybackStateCompat.ACTION_PLAY
                )
            ).build()
        }

        val bmp = CarIconLoader.getBitmap(this, station)
        val notifBuilder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(station.name)
            .setContentText(station.subtitle.ifEmpty { "Live Stream" })
            .setSmallIcon(android.R.drawable.ic_media_play)
            .addAction(playPauseAction)
            .setStyle(
                androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(mediaSession.sessionToken)
                    .setShowActionsInCompactView(0)
            )
            .setOngoing(isPlaying)

        if (bmp != null) {
            notifBuilder.setLargeIcon(bmp)
        }

        val notif = notifBuilder.build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(NOTIFICATION_ID, notif)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        CarAudioPlayer.removeListener(this)
        CarAudioPlayer.stop()
    }
}
