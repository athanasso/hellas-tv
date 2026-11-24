package com.athanasso.hellascyprustvradio.car

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.util.Log
import android.view.Surface
import androidx.core.content.ContextCompat
import androidx.media3.common.AudioAttributes as Media3AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory

object CarAudioPlayer {
    private const val TAG = "CarAudioPlayer"
    private const val USER_AGENT = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36 HellasCyprusCar/1.0"

    enum class State {
        STOPPED,
        CONNECTING,
        PLAYING,
        PAUSED,
        ERROR
    }

    fun interface PlaybackStateListener {
        fun onPlaybackStateChanged(state: State, station: CarStation?)
    }

    private var exoPlayer: ExoPlayer? = null
    private var mediaSession: MediaSessionCompat? = null
    private var currentStation: CarStation? = null
    private var currentState: State = State.STOPPED
    private var activeVideoSurface: Surface? = null

    private val listeners = mutableSetOf<PlaybackStateListener>()
    private val mainHandler = Handler(Looper.getMainLooper())

    fun addListener(listener: PlaybackStateListener) {
        listeners.add(listener)
    }

    fun removeListener(listener: PlaybackStateListener) {
        listeners.remove(listener)
    }

    fun getState(): State = currentState
    fun getCurrentStation(): CarStation? = currentStation
    fun isPlaying(): Boolean = currentState == State.PLAYING
    fun isConnecting(): Boolean = currentState == State.CONNECTING

    fun setVideoSurface(surface: Surface?) {
        mainHandler.post {
            activeVideoSurface = surface
            exoPlayer?.setVideoSurface(surface)
        }
    }

    private fun notifyListeners() {
        mainHandler.post {
            val s = currentState
            val st = currentStation
            for (listener in listeners) {
                try {
                    listener.onPlaybackStateChanged(s, st)
                } catch (e: Exception) {
                    Log.w(TAG, "Listener error", e)
                }
            }
        }
    }

    fun getMediaSession(context: Context): MediaSessionCompat {
        ensureMediaSession(context)
        return mediaSession!!
    }

    private fun ensureMediaSession(context: Context) {
        if (mediaSession != null) return

        mediaSession = MediaSessionCompat(context.applicationContext, "GreekTvMediaSession").apply {
            setFlags(
                MediaSessionCompat.FLAG_HANDLES_MEDIA_BUTTONS or
                MediaSessionCompat.FLAG_HANDLES_TRANSPORT_CONTROLS
            )
            setCallback(object : MediaSessionCompat.Callback() {
                override fun onPlay() {
                    resume()
                }
                override fun onPause() {
                    pause()
                }
                override fun onStop() {
                    stop()
                }
            })
            isActive = true
        }
    }

    private fun updateMediaSessionState(stateCode: Int) {
        val actions = PlaybackStateCompat.ACTION_PLAY or
                PlaybackStateCompat.ACTION_PAUSE or
                PlaybackStateCompat.ACTION_PLAY_PAUSE or
                PlaybackStateCompat.ACTION_STOP or
                PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS

        mediaSession?.setPlaybackState(
            PlaybackStateCompat.Builder()
                .setActions(actions)
                .setState(stateCode, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN, 1.0f)
                .build()
        )

        currentStation?.let { st ->
            mediaSession?.setMetadata(
                MediaMetadataCompat.Builder()
                    .putString(MediaMetadataCompat.METADATA_KEY_TITLE, st.name)
                    .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, "Hellas TV & Radio")
                    .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, st.subtitle)
                    .build()
            )
        }
    }

    fun play(context: Context, station: CarStation) {
        mainHandler.post {
            val appContext = context.applicationContext
            ensureMediaSession(appContext)

            // If already playing this station, do nothing
            if (currentStation?.id == station.id && currentState == State.PLAYING) {
                return@post
            }

            stopInternal()

            currentStation = station
            currentState = State.CONNECTING
            updateMediaSessionState(PlaybackStateCompat.STATE_BUFFERING)
            notifyListeners()

            // Keep service alive & update notification
            try {
                val serviceIntent = Intent(appContext, GreekTvMediaBrowserService::class.java).apply {
                    action = "com.athanasso.hellascyprustvradio.car.ACTION_PLAY"
                }
                ContextCompat.startForegroundService(appContext, serviceIntent)
            } catch (e: Exception) {
                Log.w(TAG, "Failed starting GreekTvMediaBrowserService foreground service", e)
            }

            try {
                val httpDataSourceFactory = DefaultHttpDataSource.Factory()
                    .setUserAgent(USER_AGENT)
                    .setAllowCrossProtocolRedirects(true)
                    .setConnectTimeoutMs(10000)
                    .setReadTimeoutMs(15000)

                val mediaSourceFactory = DefaultMediaSourceFactory(appContext)
                    .setDataSourceFactory(httpDataSourceFactory)

                val audioAttributes = Media3AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                    .build()

                val player = ExoPlayer.Builder(appContext)
                    .setMediaSourceFactory(mediaSourceFactory)
                    .setAudioAttributes(audioAttributes, true)
                    .setHandleAudioBecomingNoisy(true)
                    .setWakeMode(C.WAKE_MODE_NETWORK)
                    .build()

                // If TV stream, enable video track for car screen surface rendering; disable for radio
                if (station.isTvAudio) {
                    player.trackSelectionParameters = player.trackSelectionParameters
                        .buildUpon()
                        .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, false)
                        .build()
                    activeVideoSurface?.let { player.setVideoSurface(it) }
                } else {
                    player.trackSelectionParameters = player.trackSelectionParameters
                        .buildUpon()
                        .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, true)
                        .build()
                }

                player.addListener(object : Player.Listener {
                    override fun onPlaybackStateChanged(playbackState: Int) {
                        when (playbackState) {
                            Player.STATE_BUFFERING -> {
                                currentState = State.CONNECTING
                                updateMediaSessionState(PlaybackStateCompat.STATE_BUFFERING)
                                notifyListeners()
                            }
                            Player.STATE_READY -> {
                                if (player.playWhenReady) {
                                    currentState = State.PLAYING
                                    updateMediaSessionState(PlaybackStateCompat.STATE_PLAYING)
                                } else {
                                    currentState = State.PAUSED
                                    updateMediaSessionState(PlaybackStateCompat.STATE_PAUSED)
                                }
                                notifyListeners()
                            }
                            Player.STATE_ENDED -> {
                                currentState = State.STOPPED
                                updateMediaSessionState(PlaybackStateCompat.STATE_STOPPED)
                                notifyListeners()
                            }
                            Player.STATE_IDLE -> {}
                        }
                    }

                    override fun onIsPlayingChanged(isPlaying: Boolean) {
                        if (isPlaying) {
                            currentState = State.PLAYING
                            updateMediaSessionState(PlaybackStateCompat.STATE_PLAYING)
                        } else if (player.playbackState == Player.STATE_READY) {
                            currentState = State.PAUSED
                            updateMediaSessionState(PlaybackStateCompat.STATE_PAUSED)
                        }
                        notifyListeners()
                    }

                    override fun onPlayerError(error: PlaybackException) {
                        Log.e(TAG, "ExoPlayer error for ${station.name}: ${error.errorCodeName} (${error.errorCode})", error)
                        currentState = State.ERROR
                        updateMediaSessionState(PlaybackStateCompat.STATE_ERROR)
                        notifyListeners()
                    }
                })

                val mediaItem = MediaItem.Builder()
                    .setUri(Uri.parse(station.url))
                    .build()

                player.setMediaItem(mediaItem)
                player.prepare()
                player.playWhenReady = true
                exoPlayer = player
            } catch (e: Exception) {
                Log.e(TAG, "Failed initializing ExoPlayer for ${station.name}", e)
                currentState = State.ERROR
                updateMediaSessionState(PlaybackStateCompat.STATE_ERROR)
                notifyListeners()
            }
        }
    }

    fun pause() {
        mainHandler.post {
            try {
                exoPlayer?.let { player ->
                    player.playWhenReady = false
                    currentState = State.PAUSED
                    updateMediaSessionState(PlaybackStateCompat.STATE_PAUSED)
                    notifyListeners()
                }
            } catch (e: Exception) {
                Log.w(TAG, "Error pausing", e)
            }
        }
    }

    fun resume() {
        mainHandler.post {
            try {
                exoPlayer?.let { player ->
                    player.playWhenReady = true
                    currentState = State.PLAYING
                    updateMediaSessionState(PlaybackStateCompat.STATE_PLAYING)
                    notifyListeners()
                }
            } catch (e: Exception) {
                Log.w(TAG, "Error resuming", e)
            }
        }
    }

    fun toggle(context: Context, station: CarStation) {
        if (currentStation?.id == station.id) {
            if (currentState == State.PLAYING) {
                pause()
            } else if (currentState == State.PAUSED) {
                resume()
            } else {
                play(context, station)
            }
        } else {
            play(context, station)
        }
    }

    private fun stopInternal() {
        try {
            exoPlayer?.let { player ->
                player.stop()
                player.release()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Error stopping player", e)
        } finally {
            exoPlayer = null
        }
    }

    fun stop() {
        mainHandler.post {
            stopInternal()
            currentState = State.STOPPED
            updateMediaSessionState(PlaybackStateCompat.STATE_STOPPED)
            notifyListeners()
        }
    }
}
