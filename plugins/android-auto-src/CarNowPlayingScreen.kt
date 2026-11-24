package com.athanasso.hellascyprustvradio.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.*

class CarNowPlayingScreen(
    carContext: CarContext,
    private val station: CarStation
) : Screen(carContext) {

    private val playerListener = CarAudioPlayer.PlaybackStateListener { _, _ ->
        invalidate()
    }

    init {
        CarAudioPlayer.addListener(playerListener)
    }

    override fun onGetTemplate(): Template {
        val locale = CarRepository.getLocale(carContext)
        val currentState = CarAudioPlayer.getState()
        val isCurrentStation = CarAudioPlayer.getCurrentStation()?.id == station.id
        val isFav = CarRepository.isFavorite(station.id)
        val isPlayingNow = isCurrentStation && currentState == CarAudioPlayer.State.PLAYING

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

        // Display the official channel / station logo in the image box!
        paneBuilder.setImage(CarIconLoader.getIcon(carContext, station) { invalidate() })

        // Play / Pause Action
        paneBuilder.addAction(
            Action.Builder()
                .setTitle(if (isPlayingNow) CarI18n.pause(locale) else CarI18n.play(locale))
                .setOnClickListener {
                    CarAudioPlayer.toggle(carContext, station)
                }
                .build()
        )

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
