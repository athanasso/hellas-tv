package com.athanasso.hellascyprustvradio.car

import android.content.Context
import android.graphics.*
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.util.LruCache
import androidx.car.app.model.CarIcon
import androidx.core.graphics.drawable.IconCompat
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

object CarIconLoader {
    private const val TAG = "CarIconLoader"
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newFixedThreadPool(3)
    private val memoryCache = LruCache<String, Bitmap>(60)
    private val pendingUrls = mutableSetOf<String>()

    fun getIcon(context: Context, station: CarStation, onLoaded: () -> Unit): CarIcon {
        val bitmap = getBitmap(context, station, onLoaded)
        return if (bitmap != null) {
            CarIcon.Builder(IconCompat.createWithBitmap(bitmap)).build()
        } else {
            val fallback = createPlaceholderBitmap(station)
            CarIcon.Builder(IconCompat.createWithBitmap(fallback)).build()
        }
    }

    fun getBitmap(context: Context, station: CarStation, onLoaded: (() -> Unit)? = null): Bitmap? {
        val logoUrl = resolveLogoUrl(station)
        val cacheKey = if (!logoUrl.isNullOrEmpty()) logoUrl else "badge:${station.id}"

        synchronized(memoryCache) {
            val cached = memoryCache.get(cacheKey)
            if (cached != null) return cached
        }

        // Check local disk cache
        val diskFile = getDiskCacheFile(context, cacheKey)
        if (diskFile.exists()) {
            try {
                val diskBmp = BitmapFactory.decodeFile(diskFile.absolutePath)
                if (diskBmp != null) {
                    synchronized(memoryCache) { memoryCache.put(cacheKey, diskBmp) }
                    return diskBmp
                }
            } catch (e: Exception) {
                Log.w(TAG, "Error reading disk cache", e)
            }
        }

        // If no logoUrl, generate and cache text badge immediately
        if (logoUrl.isNullOrEmpty()) {
            val badge = createPlaceholderBitmap(station)
            synchronized(memoryCache) { memoryCache.put(cacheKey, badge) }
            return badge
        }

        // Fetch asynchronously from network
        synchronized(pendingUrls) {
            if (pendingUrls.contains(logoUrl)) return null
            pendingUrls.add(logoUrl)
        }

        executor.execute {
            var downloadedBmp: Bitmap? = null
            try {
                val conn = (URL(logoUrl).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 6000
                    readTimeout = 8000
                    setRequestProperty("User-Agent", "Mozilla/5.0 HellasCyprusCar/1.0")
                    instanceFollowRedirects = true
                }
                if (conn.responseCode == 200) {
                    conn.inputStream.use { stream ->
                        val original = BitmapFactory.decodeStream(stream)
                        if (original != null) {
                            downloadedBmp = fitIntoSquareBadge(original)
                        }
                    }
                }
            } catch (e: Exception) {
                Log.w(TAG, "Failed downloading logo from $logoUrl", e)
            } finally {
                synchronized(pendingUrls) { pendingUrls.remove(logoUrl) }
            }

            val finalBmp = downloadedBmp ?: createPlaceholderBitmap(station)
            synchronized(memoryCache) { memoryCache.put(cacheKey, finalBmp) }

            // Save to disk cache
            try {
                if (downloadedBmp != null) {
                    diskFile.parentFile?.mkdirs()
                    FileOutputStream(diskFile).use { out ->
                        finalBmp.compress(Bitmap.CompressFormat.PNG, 95, out)
                    }
                }
            } catch (_: Exception) {}

            if (onLoaded != null) {
                mainHandler.post {
                    onLoaded()
                }
            }
        }

        return null
    }

    private fun resolveLogoUrl(station: CarStation): String? {
        if (!station.favicon.isNullOrEmpty()) return station.favicon
        return when (station.id) {
            "ERT1.gr" -> "https://i.imgur.com/UKbCtC1.png"
            "ERT2.gr" -> "https://i.imgur.com/nMHKG3A.png"
            "ERT3.gr" -> "https://i.imgur.com/f2l9bDR.png"
            "ERTNews.gr" -> "https://i.imgur.com/HXbsPfB.png"
            "ERTWorld.gr" -> "https://i.imgur.com/f2l9bDR.png"
            "ERTSports1.gr", "ERTSports2.gr" -> "https://i.imgur.com/EsczO2H.png"
            "StarChannel.gr" -> "https://i.imgur.com/6NUpxhr.png"
            "OpenTV.gr" -> "https://opentv-static.siliconweb.com/images/open_192x192.png"
            "ANT1.gr" -> "https://www.antenna.gr/images/Logo_ANT1_black.png"
            "AlphaTV.gr" -> "https://i.imgur.com/6twzd38.png"
            "SkaiTV.gr" -> "https://i.imgur.com/mrKRFnf.png"
            "Action24.gr" -> "https://www.action24.gr/wp-content/uploads/2023/01/cropped-action24-favicon-192x192.png"
            "OneChannel.gr" -> "https://onechannel.gr/wp-content/uploads/2023/05/onechannel_logo.png"
            "KontraChannel.gr" -> "https://kontrachannel.gr/images/kontrachannel24.png"
            "MegaNews.gr" -> "https://www.megatv.com/wp-content/themes/megatv/common/imgs/favicon/android-icon-192x192.png"
            "SportFMTV1.gr" -> "https://images.ctfassets.net/4jepypi6v8wj/media_1xos3h0/c928134e3557f1776d8b32cffee3e181/1790853550217-SportFM_TV1_logo_1024.jpg"
            "SportFMTV2.gr" -> "https://images.ctfassets.net/4jepypi6v8wj/media_1r5k8b1/196361a19759c906aac64c43142fc8b4/1790853579296-SportFM_TV2_logo_1024.jpg"
            else -> null
        }
    }

    private fun fitIntoSquareBadge(src: Bitmap): Bitmap {
        val size = 256
        val output = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(output)

        // Draw rounded white badge background
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
        }
        val rectF = RectF(0f, 0f, size.toFloat(), size.toFloat())
        canvas.drawRoundRect(rectF, 28f, 28f, bgPaint)

        // Scale src bitmap keeping aspect ratio with padding
        val padding = 20f
        val maxDim = size - (padding * 2)
        val scale = Math.min(maxDim / src.width, maxDim / src.height)
        val destW = src.width * scale
        val destH = src.height * scale
        val left = (size - destW) / 2f
        val top = (size - destH) / 2f

        val destRect = RectF(left, top, left + destW, top + destH)
        val bmpPaint = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
        canvas.drawBitmap(src, null, destRect, bmpPaint)

        return output
    }

    private fun createPlaceholderBitmap(station: CarStation): Bitmap {
        val size = 256
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)

        // Background
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#002168")
        }
        canvas.drawRoundRect(RectF(0f, 0f, size.toFloat(), size.toFloat()), 28f, 28f, paint)

        // Draw label text
        val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 34f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }

        val label = if (station.name.length > 9) station.name.take(8) + "…" else station.name
        val yPos = (size / 2f) - ((textPaint.descent() + textPaint.ascent()) / 2f)
        canvas.drawText(label, size / 2f, yPos, textPaint)

        return bmp
    }

    private fun getDiskCacheFile(context: Context, key: String): File {
        val safeName = key.replace("[^a-zA-Z0-9.-]".toRegex(), "_").takeLast(64) + ".png"
        val dir = File(context.cacheDir, "car_logos")
        return File(dir, safeName)
    }
}
