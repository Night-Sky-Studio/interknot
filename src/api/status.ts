import { url } from "@interknot/types"
import { SummaryDto } from "./status.types"

const STATUS_BASE_URL = "https://status.interknot.space"

export async function getStatus(signal?: AbortSignal): Promise<SummaryDto> {
    const response = await fetch(url({
        base: STATUS_BASE_URL,
        path: "/api/v1/summary"
    }), { signal })
    if (!response.ok)
        throw new Error(`Status page returned unexpected status: ${response.status}`)
    return await response.json()
}

import type { MaintenanceDto, MaintenanceState } from "@api/status.types"

export const MAINTENANCE_LABEL: Record<MaintenanceState, string> = {
    upcoming: "Upcoming maintenance",
    active: "Maintenance in progress",
    completed: "Maintenance completed"
}

const dateTimeFormat: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
}

/** Full window in local time. The date is not repeated when both ends share a day. */
export function formatMaintenanceWindow(
    { startsAt, endsAt }: MaintenanceDto,
    options?: Intl.DateTimeFormatOptions
): string {
    return new Intl.DateTimeFormat(undefined, { ...dateTimeFormat, ...options })
        .formatRange(new Date(startsAt), new Date(endsAt))
}

/** The part of the window that matters now: when it ends if active, otherwise all of it. */
export function formatMaintenanceTime(maintenance: MaintenanceDto): string {
    if (maintenance.state !== "active")
        return formatMaintenanceWindow(maintenance)

    const end = new Date(maintenance.endsAt)
    const endsToday = end.toDateString() === new Date().toDateString()
    return `Until ${endsToday
        ? end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
        : end.toLocaleString(undefined, dateTimeFormat)}`
}
