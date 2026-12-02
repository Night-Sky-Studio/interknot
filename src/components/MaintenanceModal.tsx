import { Badge, Button, Group, Modal, Stack, Table, Text } from "@mantine/core"
import { IconExternalLink } from "@tabler/icons-react"
import { UpcomingMaintenance } from "@api/status.types"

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
    maintenance?: UpcomingMaintenance
    opened: boolean
    onClose: () => void
}

export function MaintenanceModal({ maintenance, opened, onClose }: IMaintenanceModalProps) {
    return (
        <Modal opened={opened} onClose={onClose} title={maintenance?.title ?? "Maintenance"} data-nosnippet>
            {maintenance && <Stack>
                <Group>
                    {maintenance.active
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
                    <Text style={{ whiteSpace: "pre-line" }}>{maintenance.description}</Text>}

                {maintenance.affectedResources.length > 0 && <Stack gap="xs">
                    <Text fw={500}>Affected services</Text>
                    <Group gap="xs">
                        {maintenance.affectedResources.map(r =>
                            <Badge key={r} variant="light">{r}</Badge>)}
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
            </Stack>}
        </Modal>
    )
}
