package com.athanasso.hellascyprustvradio.car

import androidx.car.app.CarAppService
import androidx.car.app.Session
import androidx.car.app.validation.HostValidator

class GreekTvCarAppService : CarAppService() {
    override fun createHostValidator(): HostValidator {
        return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
    }

    override fun onCreateSession(): Session {
        return GreekTvCarSession()
    }

    override fun onDestroy() {
        super.onDestroy()
        CarAudioPlayer.stop()
    }
}
