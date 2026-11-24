package com.athanasso.hellascyprustvradio.car

import android.graphics.Rect
import android.util.Log
import android.view.Surface
import androidx.car.app.AppManager
import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.SurfaceCallback
import androidx.car.app.SurfaceContainer
import androidx.car.app.model.*
import androidx.car.app.navigation.model.NavigationTemplate
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner

class CarNowPlayingScreen(
    carContext: CarContext,
    private val station: CarStation
) : Screen(carContext), SurfaceCallback, DefaultLifecycleObserver {

    private companion object {
        const val TAG = "CarNowPlayingScreen"
    }

    private var isVideoMode = station.isTvAudio
    private var isSurfaceAvailable = false

    private val playerListener = CarAudioPlayer.PlaybackStateListener { _, _ ->
        invalidate()
    }

    init {
        lifecycle.addObserver(this)
        CarAudioPlayer.addListener(playerListener)

        if (station.isTvAudio) {
            try {
                carContext.getCarService(AppManager::class.java).setSurfaceCallback(this)
            } catch (e: Exception) {
                Log.w(TAG, "Failed registering SurfaceCallback", e)
            }
        }
    }

    override fun onDestroy(owner: LifecycleOwner) {
        CarAudioPlayer.removeListener(playerListener)
        CarAudioPlayer.setVideoSurface(null)
        super.onDestroy(owner)
    }

    override fun onSurfaceAvailable(surfaceContainer: SurfaceContainer) {
        val s = surfaceContainer.surface
        if (s != null) {
            isSurfaceAvailable = true
            CarAudioPlayer.setVideoSurface(s)
            invalidate()
        }
    }

    override fun onSurfaceDestroyed(surfaceContainer: SurfaceContainer) {
        isSurfaceAvailable = false
        CarAudioPlayer.setVideoSurface(null)
        invalidate()
    }

    override fun onVisibleAreaChanged(visibleArea: Rect) {}
    override fun onStableAreaChanged(stableArea: Rect) {}
    override fun onScroll(distanceX: Float, distanceY: Float) {}
    override fun onFling(velocityX: Float, velocityY: Float) {}
    override fun onScale(focusX: Float, focusY: Float, scaleFactor: Float) {}

    override fun onGetTemplate(): Template {
        val locale = CarRepository.getLocale(carContext)
        val currentState = CarAudioPlayer.getState()
        val isCurrentStation = CarAudioPlayer.getCurrentStation()?.id == station.id
        val isFav = CarRepository.isFavorite(station.id)
        val isPlayingNow = isCurrentStation && currentState == CarAudioPlayer.State.PLAYING

        // If station is TV stream and video mode is active, render NavigationTemplate on car display surface
        if (station.isTvAudio && isVideoMode) {
            val actionStripBuilder = ActionStrip.Builder()

            // Back action
            actionStripBuilder.addAction(Action.BACK)

            // Play / Pause
            val playPauseTitle = if (isPlayingNow) CarI18n.pause(locale) else CarI18n.play(locale)
            actionStripBuilder.addAction(
                Action.Builder()
                    .setTitle(playPauseTitle)
                    .setOnClickListener {
                        CarAudioPlayer.toggle(carContext, station)
                    }
                    .build()
            )

            // Switch to Info mode
            actionStripBuilder.addAction(
                Action.Builder()
                    .setTitle("ℹ️ Info")
                    .setOnClickListener {
                        isVideoMode = false
                        invalidate()
                    }
                    .build()
            )

            // Favorite toggle
            val favTitle = if (isFav) "⭐" else "☆"
            actionStripBuilder.addAction(
                Action.Builder()
                    .setTitle(favTitle)
                    .setOnClickListener {
                        CarRepository.toggleFavorite(carContext, station)
                        invalidate()
                    }
                    .build()
            )

            return NavigationTemplate.Builder()
                .setActionStrip(actionStripBuilder.build())
                .build()
        }

        // PaneTemplate for Radio or Info view
        val stateTitle = if (!isCurrentStation || currentState == CarAudioPlayer.State.STOPPED) {
            CarI18n.stop(locale)
        } else when (currentState) {
            CarAudioPlayer.State.PLAYING -> CarI18n.nowPlaying(locale)
            CarAudioPlayer.State.PAUSED -> CarI18n.paused(locale)
            CarAudioPlayer.State.CONNECTING -> CarI18n.connecting(locale)
            CarAudioPlayer.State.ERROR -> CarI18n.error(locale)
            CarAudioPlayer.State.STOPPED -> CarI18n.stop(locale)
        }

        val typeLabel = if (station.isTvAudio) {
            CarI18n.tvAudioTitle(locale)
        } else if (station.countryCode == "CY") {
            CarI18n.cyprusRadiosTitle(locale)
        } else {
            CarI18n.greekRadiosTitle(locale)
        }

        val paneBuilder = Pane.Builder()

        // Status Row
        paneBuilder.addRow(
            Row.Builder()
                .setTitle(stateTitle)
                .addText(station.subtitle.ifEmpty { "Live Stream" })
                .build()
        )

        // Details Row
        paneBuilder.addRow(
            Row.Builder()
                .setTitle(typeLabel)
                .addText(if (station.isTvAudio) CarI18n.liveTvAudioDesc(locale) else "Hellas TV & Radio")
                .build()
        )

        // Play / Pause Action
        paneBuilder.addAction(
            Action.Builder()
                .setTitle(if (isPlayingNow) CarI18n.pause(locale) else CarI18n.play(locale))
                .setOnClickListener {
                    CarAudioPlayer.toggle(carContext, station)
                }
                .build()
        )

        // If TV stream, show action button to switch to Video Stream mode
        if (station.isTvAudio) {
            paneBuilder.addAction(
                Action.Builder()
                    .setTitle(if (CarI18n.isGreek(locale)) "📺 Ζωντανή Εικόνα" else "📺 Live Video")
                    .setOnClickListener {
                        isVideoMode = true
                        invalidate()
                    }
                    .build()
            )
        }

        // Stop Action
        paneBuilder.addAction(
            Action.Builder()
                .setTitle(CarI18n.stop(locale))
                .setOnClickListener {
                    CarAudioPlayer.stop()
                }
                .build()
        )

        // Favorite Toggle Action
        val favTitle = if (isFav) {
            if (CarI18n.isGreek(locale)) "⭐ Αγαπημένο" else "⭐ Favorite"
        } else {
            if (CarI18n.isGreek(locale)) "☆ Προσθήκη στα Αγαπημένα" else "☆ Add to Favorites"
        }

        paneBuilder.addAction(
            Action.Builder()
                .setTitle(favTitle)
                .setOnClickListener {
                    CarRepository.toggleFavorite(carContext, station)
                    invalidate()
                }
                .build()
        )

        return PaneTemplate.Builder(paneBuilder.build())
            .setTitle(station.name)
            .setHeaderAction(Action.BACK)
            .build()
    }
}
