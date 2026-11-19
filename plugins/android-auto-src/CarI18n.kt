package com.athanasso.hellascyprustvradio.car

object CarI18n {
    fun isGreek(locale: String): Boolean {
        return locale.equals("el", ignoreCase = true)
    }

    fun appTitle(locale: String): String {
        return if (isGreek(locale)) "Hellas TV & Radio" else "Hellas TV & Radio"
    }

    fun favoritesTitle(locale: String): String {
        return if (isGreek(locale)) "⭐ Αγαπημένα" else "⭐ Favorites"
    }

    fun greekRadiosTitle(locale: String): String {
        return if (isGreek(locale)) "📻 Ελληνικά Ραδιόφωνα" else "📻 Greek Radios"
    }

    fun cyprusRadiosTitle(locale: String): String {
        return if (isGreek(locale)) "🇨🇾 Κυπριακά Ραδιόφωνα" else "🇨🇾 Cyprus Radios"
    }

    fun tvAudioTitle(locale: String): String {
        return if (isGreek(locale)) "📺 Ήχος Τηλεόρασης & Σπορ" else "📺 TV Audio & Sports"
    }

    fun nowPlaying(locale: String): String {
        return if (isGreek(locale)) "▶ Παίζει τώρα" else "▶ Now Playing"
    }

    fun paused(locale: String): String {
        return if (isGreek(locale)) "⏸ Σε παύση" else "⏸ Paused"
    }

    fun connecting(locale: String): String {
        return if (isGreek(locale)) "⏳ Σύνδεση με ροή..." else "⏳ Connecting..."
    }

    fun error(locale: String): String {
        return if (isGreek(locale)) "⚠️ Σφάλμα ροής" else "⚠️ Stream error"
    }

    fun tapToControl(locale: String): String {
        return if (isGreek(locale)) "Πατήστε για έλεγχο" else "Tap to control"
    }

    fun play(locale: String): String {
        return if (isGreek(locale)) "Αναπαραγωγή" else "Play"
    }

    fun pause(locale: String): String {
        return if (isGreek(locale)) "Παύση" else "Pause"
    }

    fun stop(locale: String): String {
        return if (isGreek(locale)) "Διακοπή" else "Stop"
    }

    fun refresh(locale: String): String {
        return if (isGreek(locale)) "Ανανέωση" else "Refresh"
    }

    fun emptyFavorites(locale: String): String {
        return if (isGreek(locale)) "Δεν έχετε προσθέσει αγαπημένα" else "No favorites added yet"
    }

    fun emptyFavoritesHint(locale: String): String {
        return if (isGreek(locale)) "Προσθέστε σταθμούς στα αγαπημένα από το κινητό" else "Add stations or channels to favorites on your phone"
    }

    fun emptyList(locale: String): String {
        return if (isGreek(locale)) "Δεν βρέθηκαν σταθμοί" else "No stations found"
    }

    fun liveTvAudioDesc(locale: String): String {
        return if (isGreek(locale)) "Ζωντανός ήχος τηλεοπτικών καναλιών" else "Live TV audio stream"
    }
}
