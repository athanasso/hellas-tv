package com.athanasso.hellascyprustvradio.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.*

class GreekTvMainScreen(carContext: CarContext) : Screen(carContext) {

    enum class Category {
        FAVORITES,
        GREEK_RADIO,
        TV_AUDIO,
        CYPRUS_RADIO
    }

    private val playerListener = CarAudioPlayer.PlaybackStateListener { _, _ ->
        invalidate()
    }

    init {
        CarAudioPlayer.addListener(playerListener)
        CarRepository.triggerBackgroundUpdate(carContext) {
            invalidate()
        }
    }

    override fun onGetTemplate(): Template {
        val locale = CarRepository.getLocale(carContext)
        val favs = CarRepository.getFavorites(carContext)
        val greekRadios = CarRepository.getGreekRadios(carContext)
        val tvAudio = CarRepository.getTvAudioChannels(carContext)
        val cyprusRadios = CarRepository.getCyprusRadios(carContext)

        val listBuilder = ItemList.Builder()

        // 1. Now Playing banner if active
        val currentStation = CarAudioPlayer.getCurrentStation()
        val playerState = CarAudioPlayer.getState()
        if (currentStation != null && playerState != CarAudioPlayer.State.STOPPED) {
            val stateText = when (playerState) {
                CarAudioPlayer.State.PLAYING -> CarI18n.nowPlaying(locale)
                CarAudioPlayer.State.PAUSED -> CarI18n.paused(locale)
                CarAudioPlayer.State.CONNECTING -> CarI18n.connecting(locale)
                CarAudioPlayer.State.ERROR -> CarI18n.error(locale)
                CarAudioPlayer.State.STOPPED -> ""
            }

            listBuilder.addItem(
                Row.Builder()
                    .setTitle("${currentStation.name}")
                    .addText("$stateText · ${CarI18n.tapToControl(locale)}")
                    .setOnClickListener {
                        screenManager.push(CarNowPlayingScreen(carContext, currentStation))
                    }
                    .build()
            )
        }

        // 2. Favorites
        listBuilder.addItem(
            Row.Builder()
                .setTitle(CarI18n.favoritesTitle(locale))
                .addText("${favs.size} ${if (CarI18n.isGreek(locale)) "αγαπημένοι σταθμοί" else "favorite stations"}")
                .setOnClickListener {
                    screenManager.push(CarStationListScreen(carContext, Category.FAVORITES))
                }
                .build()
        )

        // 3. Greek Radios
        listBuilder.addItem(
            Row.Builder()
                .setTitle(CarI18n.greekRadiosTitle(locale))
                .addText("${greekRadios.size} ${if (CarI18n.isGreek(locale)) "σταθμοί (Sport FM, Sfera, Real, Δίεση...)" else "stations (Sport FM, Sfera, Real, Diesi...)"}")
                .setOnClickListener {
                    screenManager.push(CarStationListScreen(carContext, Category.GREEK_RADIO))
                }
                .build()
        )

        // 4. TV Audio & Sports
        listBuilder.addItem(
            Row.Builder()
                .setTitle(CarI18n.tvAudioTitle(locale))
                .addText("${tvAudio.size} ${if (CarI18n.isGreek(locale)) "κανάλια (ERT 1, ERT News, Sport FM TV...)" else "channels (ERT 1, ERT News, Sport FM TV...)"}")
                .setOnClickListener {
                    screenManager.push(CarStationListScreen(carContext, Category.TV_AUDIO))
                }
                .build()
        )

        // 5. Cyprus Radios
        listBuilder.addItem(
            Row.Builder()
                .setTitle(CarI18n.cyprusRadiosTitle(locale))
                .addText("${cyprusRadios.size} ${if (CarI18n.isGreek(locale)) "σταθμοί (Super FM, ΡΙΚ, Deejay...)" else "stations (Super FM, RIK, Deejay...)"}")
                .setOnClickListener {
                    screenManager.push(CarStationListScreen(carContext, Category.CYPRUS_RADIO))
                }
                .build()
        )

        val actionStripBuilder = ActionStrip.Builder()

        if (currentStation != null && playerState != CarAudioPlayer.State.STOPPED) {
            actionStripBuilder.addAction(
                Action.Builder()
                    .setTitle(if (playerState == CarAudioPlayer.State.PLAYING) CarI18n.pause(locale) else CarI18n.play(locale))
                    .setOnClickListener {
                        CarAudioPlayer.toggle(carContext, currentStation)
                    }
                    .build()
            )
        }

        actionStripBuilder.addAction(
            Action.Builder()
                .setTitle(CarI18n.refresh(locale))
                .setOnClickListener {
                    CarRepository.refreshPreferences(carContext)
                    invalidate()
                }
                .build()
        )

        return ListTemplate.Builder()
            .setTitle(CarI18n.appTitle(locale))
            .setHeaderAction(Action.APP_ICON)
            .setActionStrip(actionStripBuilder.build())
            .setSingleList(listBuilder.build())
            .build()
    }
}
