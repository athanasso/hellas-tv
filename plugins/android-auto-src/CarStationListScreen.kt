package com.athanasso.hellascyprustvradio.car

import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.model.*

class CarStationListScreen(
    carContext: CarContext,
    private val category: GreekTvMainScreen.Category
) : Screen(carContext) {

    private val playerListener = CarAudioPlayer.PlaybackStateListener { _, _ ->
        invalidate()
    }

    init {
        CarAudioPlayer.addListener(playerListener)
    }

    override fun onGetTemplate(): Template {
        val locale = CarRepository.getLocale(carContext)

        val title = when (category) {
            GreekTvMainScreen.Category.FAVORITES -> CarI18n.favoritesTitle(locale)
            GreekTvMainScreen.Category.GREEK_RADIO -> CarI18n.greekRadiosTitle(locale)
            GreekTvMainScreen.Category.TV_AUDIO -> CarI18n.tvAudioTitle(locale)
            GreekTvMainScreen.Category.CYPRUS_RADIO -> CarI18n.cyprusRadiosTitle(locale)
        }

        val stations: List<CarStation> = when (category) {
            GreekTvMainScreen.Category.FAVORITES -> CarRepository.getFavorites(carContext)
            GreekTvMainScreen.Category.GREEK_RADIO -> CarRepository.getGreekRadios(carContext)
            GreekTvMainScreen.Category.TV_AUDIO -> CarRepository.getTvAudioChannels(carContext)
            GreekTvMainScreen.Category.CYPRUS_RADIO -> CarRepository.getCyprusRadios(carContext)
        }

        val currentPlaying = CarAudioPlayer.getCurrentStation()
        val playerState = CarAudioPlayer.getState()

        val listBuilder = ItemList.Builder()

        if (stations.isEmpty()) {
            val emptyMsg = if (category == GreekTvMainScreen.Category.FAVORITES) {
                "${CarI18n.emptyFavorites(locale)}\n${CarI18n.emptyFavoritesHint(locale)}"
            } else {
                CarI18n.emptyList(locale)
            }
            listBuilder.setNoItemsMessage(emptyMsg)
        } else {
            // Android Auto ListTemplate limit is typically up to 100 items per list (safe limit 100)
            val displayStations = stations.take(100)
            for (st in displayStations) {
                val isThisPlaying = currentPlaying?.id == st.id && playerState == CarAudioPlayer.State.PLAYING
                val isThisConnecting = currentPlaying?.id == st.id && playerState == CarAudioPlayer.State.CONNECTING

                val titlePrefix = if (isThisPlaying) "▶ " else if (isThisConnecting) "⏳ " else ""
                val subtitle = if (isThisPlaying) {
                    "${CarI18n.nowPlaying(locale)} · ${st.subtitle}"
                } else if (isThisConnecting) {
                    "${CarI18n.connecting(locale)} · ${st.subtitle}"
                } else {
                    st.subtitle
                }

                val rowBuilder = Row.Builder()
                    .setTitle("$titlePrefix${st.name}")
                    .addText(subtitle.ifEmpty { st.countryCode })
                    .setImage(CarIconLoader.getIcon(carContext, st) { invalidate() }, Row.IMAGE_TYPE_LARGE)
                    .setOnClickListener {
                        CarAudioPlayer.play(carContext, st)
                        screenManager.push(CarNowPlayingScreen(carContext, st))
                    }

                listBuilder.addItem(rowBuilder.build())
            }
        }

        val actionStripBuilder = ActionStrip.Builder()

        if (currentPlaying != null && playerState != CarAudioPlayer.State.STOPPED) {
            actionStripBuilder.addAction(
                Action.Builder()
                    .setTitle(if (playerState == CarAudioPlayer.State.PLAYING) CarI18n.pause(locale) else CarI18n.play(locale))
                    .setOnClickListener {
                        CarAudioPlayer.toggle(carContext, currentPlaying)
                    }
                    .build()
            )
        }

        return ListTemplate.Builder()
            .setTitle(title)
            .setHeaderAction(Action.BACK)
            .setActionStrip(actionStripBuilder.build())
            .setSingleList(listBuilder.build())
            .build()
    }
}
