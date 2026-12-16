export type MaintenanceState = "upcoming" | "active" | "completed"
export type PageStatus = "operational" | "degraded" | "outage" | "maintenance"
export type IncidentStatus = "investigating" | "identified" | "monitoring" | "resolved"
export type Impact = "minor" | "major" | "critical"

export interface MonitorRefDto {
    id: number
    name: string
}

export interface IncidentUpdateDto {
    id: number
    status: IncidentStatus
    message: string
    createdAt: string
    /** Only filled for signed-in requests. */
    author: string | null
}

export interface IncidentDto {
    id: number
    title: string
    status: IncidentStatus
    impact: Impact
    source: "auto" | "manual"
    startedAt: string
    resolvedAt: string | null
    monitors: MonitorRefDto[]
    /** Newest first. */
    updates: IncidentUpdateDto[]
}

export interface MaintenanceDto {
    id: number
    title: string
    description: string
    startsAt: string
    endsAt: string
    state: MaintenanceState
    monitors: MonitorRefDto[]
}

export interface SummaryDto {
    status: PageStatus
    /** Unresolved incidents only. */
    incidents: IncidentDto[]
    /** Active windows first, then upcoming ones; tell them apart by `state`. */
    maintenance: MaintenanceDto[]
}