package com.athanasso.hellascyprustvradio.car

import android.content.Intent
import androidx.car.app.Screen
import androidx.car.app.Session

class GreekTvCarSession : Session() {
    override fun onCreateScreen(intent: Intent): Screen {
        return GreekTvMainScreen(carContext)
    }
}
