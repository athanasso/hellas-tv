package com.athanasso.hellascyprustvradio.car

import android.content.pm.ApplicationInfo
import androidx.car.app.CarAppService
import androidx.car.app.Session
import androidx.car.app.validation.HostValidator

class GreekTvCarAppService : CarAppService() {
    override fun createHostValidator(): HostValidator {
        return if ((applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
        } else {
            try {
                HostValidator.Builder(this)
                    .addAllowedHosts(androidx.car.app.R.array.hosts_allowlist_sample)
                    .build()
            } catch (e: Exception) {
                HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
            }
        }
    }

    override fun onCreateSession(): Session {
        return GreekTvCarSession()
    }

    override fun onDestroy() {
        super.onDestroy()
        CarAudioPlayer.stop()
    }
}
