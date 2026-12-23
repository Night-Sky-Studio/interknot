/** Formats time in milliseconds into a string in the format HH:MM:SS */
export function formatTime(time: number) {
    time = Math.ceil(time / 1000)
    const hours = Math.floor(time / 3600)
    const hoursStr = hours > 0 ? `${hours}:` : ''
    const minutes = Math.floor((time % 3600) / 60)
    const minutesStr = minutes >= 0 && minutes < 10 ? minutes.toString().padStart(2, '0') : `${minutes}`
    const seconds = time % 60
    return `${hoursStr}${minutesStr}:${seconds.toString().padStart(2, '0')}`
}

/** Relative time such as "2 hours ago". Uses English unless a locale is given. */
export function timeAgoIntl(date: Date | string, locale?: string) {
    if (typeof date === "string") {
        date = new Date(date)
    }

    const rtf = new Intl.RelativeTimeFormat(locale ?? "en", { numeric: "auto" })

    const seconds = Math.floor((date.getTime() - Date.now()) / 1000)

    if (Math.abs(seconds) <= 60) {
        return locale ? rtf.format(0, "second") : "just now"
    }

    const ranges = {
        year: 3600 * 24 * 365,
        month: 3600 * 24 * 30,
        week: 3600 * 24 * 7,
        day: 3600 * 24,
        hour: 3600,
        minute: 60,
    }

    for (const [unit, value] of Object.entries(ranges)) {
        if (Math.abs(seconds) >= value) {
            return rtf.format(Math.round(seconds / value), unit as Intl.RelativeTimeFormatUnit)
        }
    }

    return rtf.format(seconds, "second")
}