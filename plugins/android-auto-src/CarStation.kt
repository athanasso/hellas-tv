package com.athanasso.hellascyprustvradio.car

data class CarStation(
    val id: String,
    val name: String,
    val url: String,
    val subtitle: String = "",
    val countryCode: String = "GR",
    val isTvAudio: Boolean = false,
    val favicon: String? = null
)
