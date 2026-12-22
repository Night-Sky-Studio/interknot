import React, { useState, useEffect } from "react"
import { BackendState, getStatus } from "../api/data"
import { getStatus as getStatusSummary } from "../api/status"
import type { MaintenanceDto } from "../api/status.types"
import { IResult, match } from "@interknot/types"
import { getRarityIcon } from "./icons/Icons"

export interface BackendContextType {
    state: IResult<BackendState> | null
    /** Active or next upcoming maintenance, as reported by the status page. */
    maintenance: MaintenanceDto | undefined
    isUnderMaintenance: boolean
    /** Whether profiles can be updated or added. False until the status page has responded. */
    updatesEnabled: boolean
}

/** How often the maintenance state is refreshed while the page is visible. */
const STATUS_REFRESH_INTERVAL = 60 * 1000
/** Must be shorter than the refresh interval, so that a slow request fails before it's superseded. */
const STATUS_REQUEST_TIMEOUT = 10 * 1000

const BackendContext = React.createContext<BackendContextType>({
    state: null,
    maintenance: undefined,
    isUnderMaintenance: false,
    updatesEnabled: false
})

interface IBackendProviderProps {
    children: React.ReactNode
    //checkInterval?: number
}

export function BackendProvider({ children/*, checkInterval = 5 * 60 * 1000*/ }: IBackendProviderProps): React.ReactElement {
    const [status, setStatus] = useState<IResult<BackendState> | null>(null)
    const [maintenance, setMaintenance] = useState<MaintenanceDto | undefined>(undefined)
    const [maintenanceLoaded, setMaintenanceLoaded] = useState(false)

    const fetchStatus = async () => {
        const result = await getStatus()

        // inject rarity icons
        result.data?.filters["Rarity"].forEach(v => {
            if (v.img === "") {
                v.img = match(v.value, [
                    ["2", getRarityIcon(2)],
                    ["3", getRarityIcon(3)],
                    ["4", getRarityIcon(4)],
                    () => ""
                ])
            }
        })

        return result
    }

    useEffect(() => {
        fetchStatus().then((result) => {
            setStatus(result)
        })
        // const interval = setInterval(fetchStatus, checkInterval)
        // return () => clearInterval(interval)
    }, [])

    // Keep the maintenance state current: poll while visible, and refresh on return to the tab
    useEffect(() => {
        // Only the latest request may update the state. Compare against this rather than checking
        // for an aborted signal: a timed out request is aborted too, but still has to be handled.
        let latest: AbortController | undefined

        const refresh = async () => {
            latest?.abort()
            const request = latest = new AbortController()
            const timeout = setTimeout(() => request.abort(), STATUS_REQUEST_TIMEOUT)
            try {
                const summary = await getStatusSummary(request.signal)
                    .finally(() => clearTimeout(timeout))
                if (request !== latest) return
                setMaintenance(summary.maintenance?.[0])
            } catch (e) {
                if (request !== latest) return
                console.warn("Failed to load the status page summary", e)
                // Keep the last known maintenance through a failed refresh, but only until its
                // window ends: an unreachable status page must not block updates indefinitely
                setMaintenance(prev => prev && Date.parse(prev.endsAt) <= Date.now() ? undefined : prev)
            }
            setMaintenanceLoaded(true)
        }

        const refreshIfVisible = () => {
            if (document.visibilityState === "visible") refresh().then(() => { })
        }

        refresh().then(() => { })
        const interval = setInterval(refreshIfVisible, STATUS_REFRESH_INTERVAL)
        document.addEventListener("visibilitychange", refreshIfVisible)
        return () => {
            latest?.abort()
            latest = undefined
            clearInterval(interval)
            document.removeEventListener("visibilitychange", refreshIfVisible)
        }
    }, [])

    // Active windows always come first in the summary
    const isUnderMaintenance = maintenance?.state === "active"
    const updatesEnabled = maintenanceLoaded && !isUnderMaintenance

    return (
        <BackendContext.Provider value={{ state: status, maintenance, isUnderMaintenance, updatesEnabled }}>
            {children}
        </BackendContext.Provider>
    )
}

export function useBackend(): BackendContextType {
    const context = React.useContext(BackendContext)
    if (!context) {
        throw new Error("useBackend must be used within a BackendProvider")
    }
    return context
}