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
        // An unreachable status page must not block updates, so a failure counts as no maintenance
        getStatusSummary()
            .then(summary => setMaintenance(summary.maintenance?.[0]))
            .catch(e => console.warn("Failed to load the status page summary", e))
            .finally(() => setMaintenanceLoaded(true))
        // const interval = setInterval(fetchStatus, checkInterval)
        // return () => clearInterval(interval)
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