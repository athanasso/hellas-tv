package com.athanasso.hellascyprustvradio.car

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import android.util.Log

object CarAudioPlayer {
    private const val TAG = "CarAudioPlayer"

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

    private var mediaPlayer: MediaPlayer? = null
    private var mediaSession: MediaSessionCompat? = null
    private var audioManager: AudioManager? = null
    private var audioFocusRequest: AudioFocusRequest? = null

    private var currentStation: CarStation? = null
    private var currentState: State = State.STOPPED
    private var pausedByTransientLoss = false

    private val listeners = mutableSetOf<PlaybackStateListener>()
    private val mainHandler = Handler(Looper.getMainLooper())

    private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
            AudioManager.AUDIOFOCUS_GAIN -> {
                mediaPlayer?.setVolume(1.0f, 1.0f)
                if (pausedByTransientLoss) {
                    pausedByTransientLoss = false
                    resume()
                }
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                mediaPlayer?.setVolume(0.2f, 0.2f)
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                if (currentState == State.PLAYING) {
                    pausedByTransientLoss = true
                    pause()
                }
            }
            AudioManager.AUDIOFOCUS_LOSS -> {
                pausedByTransientLoss = false
                stop()
            }
        }
    }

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

        audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

        mediaSession = MediaSessionCompat(context, "GreekTvMediaSession").apply {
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

    private fun requestAudioFocus(): Boolean {
        val am = audioManager ?: return false
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                )
                .setAcceptsDelayedFocusGain(true)
                .setOnAudioFocusChangeListener(focusChangeListener, mainHandler)
                .build()
            audioFocusRequest = req
            am.requestAudioFocus(req) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        } else {
            @Suppress("DEPRECATION")
            am.requestAudioFocus(
                focusChangeListener,
                AudioManager.STREAM_MUSIC,
                AudioManager.AUDIOFOCUS_GAIN
            ) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
        }
    }

    private fun abandonAudioFocus() {
        val am = audioManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
        } else {
            @Suppress("DEPRECATION")
            am.abandonAudioFocus(focusChangeListener)
        }
    }

    private fun updateMediaSessionState(stateCode: Int) {
        val actions = PlaybackStateCompat.ACTION_PLAY or
                PlaybackStateCompat.ACTION_PAUSE or
                PlaybackStateCompat.ACTION_PLAY_PAUSE or
                PlaybackStateCompat.ACTION_STOP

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
        ensureMediaSession(context)

        // If already playing this station, do nothing
        if (currentStation?.id == station.id && currentState == State.PLAYING) {
            return
        }

        stop()

        currentStation = station
        currentState = State.CONNECTING
        updateMediaSessionState(PlaybackStateCompat.STATE_BUFFERING)
        notifyListeners()

        requestAudioFocus()

        try {
            val mp = MediaPlayer()
            mediaPlayer = mp

            mp.setWakeMode(context, PowerManager.PARTIAL_WAKE_LOCK)
            mp.setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            )

            mp.setDataSource(context, Uri.parse(station.url))

            mp.setOnPreparedListener { player ->
                if (mediaPlayer == player) {
                    player.start()
                    currentState = State.PLAYING
                    updateMediaSessionState(PlaybackStateCompat.STATE_PLAYING)
                    notifyListeners()
                }
            }

            mp.setOnErrorListener { player, what, extra ->
                Log.e(TAG, "MediaPlayer error: what=$what, extra=$extra for ${station.name}")
                if (mediaPlayer == player) {
                    currentState = State.ERROR
                    updateMediaSessionState(PlaybackStateCompat.STATE_ERROR)
                    notifyListeners()
                }
                true
            }

            mp.setOnCompletionListener {
                currentState = State.STOPPED
                updateMediaSessionState(PlaybackStateCompat.STATE_STOPPED)
                notifyListeners()
            }

            mp.prepareAsync()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start playback for ${station.name}", e)
            currentState = State.ERROR
            updateMediaSessionState(PlaybackStateCompat.STATE_ERROR)
            notifyListeners()
        }
    }

    fun pause() {
        try {
            if (currentState == State.PLAYING && mediaPlayer?.isPlaying == true) {
                mediaPlayer?.pause()
                currentState = State.PAUSED
                updateMediaSessionState(PlaybackStateCompat.STATE_PAUSED)
                notifyListeners()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Error pausing", e)
        }
    }

    fun resume() {
        try {
            if (currentState == State.PAUSED && mediaPlayer != null) {
                requestAudioFocus()
                mediaPlayer?.start()
                currentState = State.PLAYING
                updateMediaSessionState(PlaybackStateCompat.STATE_PLAYING)
                notifyListeners()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Error resuming", e)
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

    fun stop() {
        try {
            mediaPlayer?.let { mp ->
                if (mp.isPlaying) {
                    mp.stop()
                }
                mp.reset()
                mp.release()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Error stopping", e)
        } finally {
            mediaPlayer = null
            currentState = State.STOPPED
            updateMediaSessionState(PlaybackStateCompat.STATE_STOPPED)
            abandonAudioFocus()
            notifyListeners()
        }
    }
}
