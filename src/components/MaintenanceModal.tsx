import { Badge, Button, Group, Modal, Stack, Text, Title } from "@mantine/core"
import { IconExternalLink } from "@tabler/icons-react"
import { type MaintenanceDto } from "@api/status.types"
import { formatMaintenanceWindow } from "@api/status"
import { MantineMd } from "./MantineMd"

export const STATUS_PAGE_URL = "https://status.interknot.space"

export interface IMaintenanceModalProps {
    maintenance?: MaintenanceDto
    opened: boolean
    onClose: () => void
}

export function MaintenanceModal({ maintenance, opened, onClose }: IMaintenanceModalProps) {
    return (
        <Modal data-nosnippet opened={opened} onClose={onClose} 
            title={<Title order={3} component="span">{maintenance?.title ?? "Maintenance"}</Title>}
            size="lg" centered>
            {/* The maintenance can end while the dialog is open */}
            { !maintenance && <Text>There is no ongoing or scheduled maintenance.</Text> }
            { maintenance && <Stack>
                <Group gap="xs">
                    {maintenance.state === "active"
                        ? <Badge c="black">In progress</Badge>
                        : <Badge variant="outline">Scheduled</Badge>}
                    <Text size="sm">{formatMaintenanceWindow(maintenance, { timeZoneName: "short" })}</Text>
                </Group>

                {maintenance.description &&
                    <MantineMd>{maintenance.description}</MantineMd>}

                {maintenance.monitors.length > 0 && <Stack gap="xs">
                    <Text fw={500}>Affected services</Text>
                    <Group gap="xs">
                        {maintenance.monitors.map(r =>
                            <Badge key={r.id} variant="default" size="lg" tt="none" fw={500}>{r.name}</Badge>)}
                    </Group>
                </Stack>}

                <Text c="dimmed" size="sm">
                    Some features of Inter-Knot may be unavailable during this time.
                    Check the status page for live updates.
                </Text>

                <Button component="a" href={STATUS_PAGE_URL} target="_blank" rel="noopener"
                    rightSection={<IconExternalLink size={18} />}>
                    Open status page
                </Button>
            </Stack> }
        </Modal>
    )
}
