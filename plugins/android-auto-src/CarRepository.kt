package com.athanasso.hellascyprustvradio.car

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

object CarRepository {
    private const val TAG = "CarRepository"

    private val RADIO_BROWSER_SERVERS = arrayOf(
        "https://de1.api.radio-browser.info",
        "https://nl1.api.radio-browser.info",
        "https://at1.api.radio-browser.info"
    )

    @Volatile
    private var allRadioStations: List<CarStation>? = null

    @Volatile
    private var allTvChannels: List<CarStation>? = null

    @Volatile
    private var cachedLocale: String = if (Locale.getDefault().language.equals("el", ignoreCase = true)) "el" else "en"

    @Volatile
    private var favoriteRadioIds: MutableSet<String> = mutableSetOf()

    @Volatile
    private var favoriteTvIds: MutableSet<String> = mutableSetOf()

    @Volatile
    private var hasTriggeredNetworkSync = false

    fun getLocale(context: Context): String {
        refreshPreferences(context)
        return cachedLocale
    }

    fun isFavorite(id: String): Boolean {
        return favoriteRadioIds.contains(id) || favoriteTvIds.contains(id)
    }

    fun toggleFavorite(context: Context, station: CarStation) {
        val targetSet = if (station.isTvAudio) favoriteTvIds else favoriteRadioIds
        val storageKey = if (station.isTvAudio) "greek-tv:favorites-v1" else "greek-tv:radio-favorites-v1"

        if (targetSet.contains(station.id)) {
            targetSet.remove(station.id)
        } else {
            targetSet.add(station.id)
        }

        // Persist to SQLite catalystLocalStorage
        try {
            val dbFile = context.getDatabasePath("RKStorage")
            if (dbFile.exists()) {
                val db = SQLiteDatabase.openDatabase(dbFile.path, null, SQLiteDatabase.OPEN_READWRITE)
                val arr = JSONArray(targetSet)
                db.execSQL(
                    "INSERT OR REPLACE INTO catalystLocalStorage (key, value) VALUES (?, ?)",
                    arrayOf(storageKey, arr.toString())
                )
                db.close()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Failed to persist favorite to RKStorage", e)
        }
    }

    fun refreshPreferences(context: Context) {
        val defaultLocale = if (Locale.getDefault().language.equals("el", ignoreCase = true)) "el" else "en"
        try {
            val dbFile = context.getDatabasePath("RKStorage")
            if (!dbFile.exists()) {
                cachedLocale = defaultLocale
                return
            }

            val db = SQLiteDatabase.openDatabase(dbFile.path, null, SQLiteDatabase.OPEN_READONLY)
            val cursor = db.rawQuery(
                "SELECT key, value FROM catalystLocalStorage WHERE key IN (?, ?, ?)",
                arrayOf("greek-tv:language-v1", "greek-tv:radio-favorites-v1", "greek-tv:favorites-v1")
            )

            while (cursor.moveToNext()) {
                val key = cursor.getString(0)
                val value = cursor.getString(1)
                when (key) {
                    "greek-tv:language-v1" -> {
                        if (value == "el" || value == "en") cachedLocale = value
                    }
                    "greek-tv:radio-favorites-v1" -> {
                        if (!value.isNullOrEmpty()) {
                            try {
                                val arr = JSONArray(value)
                                val set = mutableSetOf<String>()
                                for (i in 0 until arr.length()) {
                                    set.add(arr.getString(i))
                                }
                                favoriteRadioIds = set
                            } catch (_: Exception) {}
                        }
                    }
                    "greek-tv:favorites-v1" -> {
                        if (!value.isNullOrEmpty()) {
                            try {
                                val arr = JSONArray(value)
                                val set = mutableSetOf<String>()
                                for (i in 0 until arr.length()) {
                                    set.add(arr.getString(i))
                                }
                                favoriteTvIds = set
                            } catch (_: Exception) {}
                        }
                    }
                }
            }
            cursor.close()
            db.close()
        } catch (e: Exception) {
            Log.w(TAG, "Error reading preferences from RKStorage", e)
            cachedLocale = defaultLocale
        }
    }

    private fun loadBundledTvChannels(context: Context): List<CarStation> {
        val existing = allTvChannels
        if (existing != null) return existing

        val list = mutableListOf<CarStation>()
        try {
            context.assets.open("car_tv_channels.json").use { stream ->
                InputStreamReader(stream, Charsets.UTF_8).use { reader ->
                    val text = reader.readText()
                    val arr = JSONArray(text)
                    for (i in 0 until arr.length()) {
                        val obj = arr.getJSONObject(i)
                        list.add(
                            CarStation(
                                id = obj.optString("id"),
                                name = obj.optString("name"),
                                url = obj.optString("url"),
                                subtitle = obj.optString("subtitle", "TV Live Audio"),
                                countryCode = obj.optString("countryCode", "GR"),
                                isTvAudio = true,
                                favicon = obj.optString("favicon").ifEmpty { null }
                            )
                        )
                    }
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed loading car_tv_channels.json", e)
        }
        allTvChannels = list
        return list
    }

    private fun loadBundledRadioStations(context: Context): List<CarStation> {
        val existing = allRadioStations
        if (existing != null) return existing

        val list = mutableListOf<CarStation>()
        try {
            context.assets.open("car_radio_stations.json").use { stream ->
                InputStreamReader(stream, Charsets.UTF_8).use { reader ->
                    val text = reader.readText()
                    val arr = JSONArray(text)
                    for (i in 0 until arr.length()) {
                        val obj = arr.getJSONObject(i)
                        list.add(
                            CarStation(
                                id = obj.optString("id"),
                                name = obj.optString("name"),
                                url = obj.optString("url"),
                                subtitle = obj.optString("subtitle"),
                                countryCode = obj.optString("countryCode", "GR"),
                                isTvAudio = false,
                                favicon = obj.optString("favicon").ifEmpty { null }
                            )
                        )
                    }
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "Failed loading car_radio_stations.json", e)
        }
        allRadioStations = list
        return list
    }

    fun getGreekRadios(context: Context): List<CarStation> {
        return loadBundledRadioStations(context).filter { it.countryCode == "GR" }
    }

    fun getCyprusRadios(context: Context): List<CarStation> {
        return loadBundledRadioStations(context).filter { it.countryCode == "CY" }
    }

    fun getTvAudioChannels(context: Context): List<CarStation> {
        return loadBundledTvChannels(context)
    }

    fun getFavorites(context: Context): List<CarStation> {
        refreshPreferences(context)
        val radios = loadBundledRadioStations(context)
        val tvs = loadBundledTvChannels(context)

        val favs = mutableListOf<CarStation>()

        // Add favorite radios
        for (st in radios) {
            if (favoriteRadioIds.contains(st.id)) {
                favs.add(st)
            }
        }

        // Add favorite TV channels
        for (tv in tvs) {
            if (favoriteTvIds.contains(tv.id)) {
                favs.add(tv)
            }
        }

        return favs
    }

    fun triggerBackgroundUpdate(context: Context, onUpdated: () -> Unit) {
        if (hasTriggeredNetworkSync) return
        hasTriggeredNetworkSync = true

        Thread {
            for (server in RADIO_BROWSER_SERVERS) {
                try {
                    val url = URL("$server/json/stations/search?countrycode=GR&hidebroken=true&order=clickcount&reverse=true&limit=80")
                    val conn = (url.openConnection() as HttpURLConnection).apply {
                        connectTimeout = 6000
                        readTimeout = 8000
                        setRequestProperty("User-Agent", "HellasCyprusCar/1.0")
                    }

                    if (conn.responseCode == 200) {
                        val text = conn.inputStream.bufferedReader().use { it.readText() }
                        val arr = JSONArray(text)
                        val updated = mutableListOf<CarStation>()

                        // Keep existing custom curated top list
                        val current = loadBundledRadioStations(context)
                        val knownIds = current.map { it.id }.toSet()
                        updated.addAll(current)

                        for (i in 0 until arr.length()) {
                            val obj = arr.getJSONObject(i)
                            val id = obj.optString("stationuuid")
                            if (!knownIds.contains(id)) {
                                val name = obj.optString("name").trim()
                                val streamUrl = obj.optString("url_resolved", obj.optString("url")).trim()
                                val tags = obj.optString("tags").split(",").map { it.trim() }.filter { it.isNotEmpty() }.take(2).joinToString(", ")
                                if (name.isNotEmpty() && streamUrl.isNotEmpty()) {
                                    updated.add(
                                        CarStation(
                                            id = id,
                                            name = name,
                                            url = streamUrl,
                                            subtitle = tags,
                                            countryCode = "GR",
                                            isTvAudio = false
                                        )
                                    )
                                }
                            }
                        }

                        allRadioStations = updated
                        Handler(Looper.getMainLooper()).post {
                            onUpdated()
                        }
                        break
                    }
                } catch (e: Exception) {
                    Log.w(TAG, "Radio browser update failed on $server", e)
                }
            }
        }.start()
    }
}
