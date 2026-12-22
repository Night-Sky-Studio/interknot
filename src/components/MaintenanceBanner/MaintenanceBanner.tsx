import React from "react"
import { Container, UnstyledButton } from "@mantine/core"
import { IconAlertTriangle, IconChevronRight } from "@tabler/icons-react"
import type { MaintenanceDto } from "@api/status.types"
import { formatMaintenanceTime, MAINTENANCE_LABEL } from "@api/status"
import "./MaintenanceBanner.css"

export interface IMaintenanceBannerProps {
    maintenance: MaintenanceDto
    onClick: () => void
    ref?: React.Ref<HTMLButtonElement>
}

export function MaintenanceBanner({ maintenance, onClick, ref }: IMaintenanceBannerProps): React.ReactElement {
    return (
        <UnstyledButton ref={ref} className="maintenance-banner" data-state={maintenance.state}
            data-nosnippet aria-haspopup="dialog" onClick={onClick}>
            <Container size="1600px" className="maintenance-banner-content">
                <IconAlertTriangle className="maintenance-banner-icon" size={20} aria-hidden />
                <span className="maintenance-banner-label">{MAINTENANCE_LABEL[maintenance.state]}</span>
                <span className="maintenance-banner-title">{maintenance.title}</span>
                <span className="maintenance-banner-time">{formatMaintenanceTime(maintenance)}</span>
                <span className="maintenance-banner-action">
                    <span className="maintenance-banner-action-label">Details</span>
                    <IconChevronRight size={18} aria-hidden />
                </span>
            </Container>
        </UnstyledButton>
    )
}
