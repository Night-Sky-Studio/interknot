import { Badge, Button, Group, Modal, Stack, Table, Text } from "@mantine/core"
import { IconExternalLink } from "@tabler/icons-react"
import { type MaintenanceDto } from "@api/status.types"
import { MantineMd } from "./MantineMd";

export const STATUS_PAGE_URL = "https://status.interknot.space"

const dateFormat: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
}

function formatDate(date: string): string {
    return new Date(date).toLocaleString(undefined, dateFormat)
}

export interface IMaintenanceModalProps {
    maintenance?: MaintenanceDto
    opened: boolean
    onClose: () => void
}

export function MaintenanceModal({ maintenance, opened, onClose }: IMaintenanceModalProps) {
    return (
        <Modal data-nosnippet opened={opened} onClose={onClose} 
            title={maintenance?.title ?? "Maintenance"} 
            size="xl">
            { maintenance && <Stack>
                <Group>
                    {maintenance.state == "active"
                        ? <Badge color="red">In progress</Badge>
                        : <Badge color="yellow">Scheduled</Badge>}
                </Group>

                <Table variant="vertical" withTableBorder>
                    <Table.Tbody>
                        <Table.Tr>
                            <Table.Th w={120}>Starts</Table.Th>
                            <Table.Td>{formatDate(maintenance.startsAt)}</Table.Td>
                        </Table.Tr>
                        <Table.Tr>
                            <Table.Th>Ends</Table.Th>
                            <Table.Td>{formatDate(maintenance.endsAt)}</Table.Td>
                        </Table.Tr>
                    </Table.Tbody>
                </Table>

                {maintenance.description &&
                    <MantineMd>{maintenance.description}</MantineMd>}

                {maintenance.monitors.length > 0 && <Stack gap="xs">
                    <Text fw={500}>Affected services</Text>
                    <Group gap="xs">
                        {maintenance.monitors.map(r =>
                            <Badge key={r.id} variant="light">{r.name}</Badge>)}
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
