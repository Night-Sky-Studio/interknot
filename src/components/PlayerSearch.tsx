import { Card, CloseButton, TextInput, Title, Group, ActionIcon, Loader, Text, Popover } from "@mantine/core"
import { IconQuestionMark, IconSearch, IconSend2 } from "@tabler/icons-react"
import { useCallback, useEffect, useRef, useState } from "react"
import { useDebouncedValue } from "@mantine/hooks"
import { ProfileInfo } from "@interknot/types"
import { getProfile, searchUsers } from "../api/data"
import { useBackend } from "./BackendProvider"

function isUidValid(uid?: string | number): boolean {
    if (uid === undefined) return false
    const uidNum = typeof uid === "string" ? Number(uid) : uid
    return !isNaN(uidNum) && uidNum >= 10000000 && uidNum <= 2000000000 && Number.isInteger(uidNum)
}

function looksNumeric(str: string): boolean {
    const trimmed = str.trim()
    return trimmed.length > 0 && /^\d+$/.test(trimmed)
}

export default function PlayerSearch({ search }: { search: (result: ProfileInfo[]) => void }): React.ReactElement {
    const [value, setValue] = useState(""),
        [error, setError] = useState(""),
        [loading, setLoading] = useState(false)

    const [debounced] = useDebouncedValue(value, 250)

    const { isUnderMaintenance, updatesEnabled } = useBackend()

    // Identifies the latest profile lookup. Results of any other lookup are stale.
    const lookupId = useRef(0)

    const fetchProfile = useCallback(async (uid: string) => {
        if (isUnderMaintenance) {
            search([])
            setError("New profiles can't be added during maintenance")
            return
        }
        if (!updatesEnabled) return
        const id = ++lookupId.current
        setLoading(true)
        setError("")
        try {
            const user = await getProfile(Number(uid))
            if (id !== lookupId.current) return
            if (user.error) {
                setError(user.error.message ?? user.error.status)
                return
            }
            search(user.data ? [user.data] : [])
        } catch (e: any) {
            if (id !== lookupId.current) return
            setError(e?.message ?? "Something went wrong")
        } finally {
            if (id === lookupId.current) setLoading(false)
        }
    }, [isUnderMaintenance, updatesEnabled, search])

    // react to the debounced input
    useEffect(() => {
        let canceled = false

        const run = async () => {
            const query = debounced.trim()
            if (query.length === 0) {
                search([])
                return
            }

            // lookup existing profile
            const result = await searchUsers(query)
                .catch(() => undefined)
            if (canceled) return

            const found = result?.data ?? []
            if (found.length > 0) {
                search(found)
                return
            }

            // fallback - adding new profile
            if (isUidValid(query)) {
                await fetchProfile(query)
            } else {
                search([])
            }

        }

        run().then()

        return () => {
            canceled = true
            // Discard the pending lookup, which then won't reset the loading state by itself
            lookupId.current++
            setLoading(false)
        }
    }, [debounced, fetchProfile, search])

    const onSubmit = () => {
        const query = value.trim()
        if (query === "") {
            setError("That's an empty field, you doofus")
            return
        }
        // Submitting adds a profile. Existing ones are already found by the debounced search,
        // which also reports when the profile would have to be added.
        if (isUnderMaintenance) return
        if (!looksNumeric(query)) {
            setError("Adding profile by Nickname is not supported")
            return
        }
        if (!isUidValid(query)) {
            setError("Invalid UID number")
            return
        }
        fetchProfile(query)
    }

    return (
        <Card shadow="md" m="2rem 0" p="xl">
            <Card.Section>
                <Group justify="center" gap="xs">
                    <Title order={3} ta="center">Proxy search</Title>
                    <Popover position="top" width="min(20rem, calc(100vw - 2rem))" withArrow>
                        <Popover.Dropdown>
                            <Text size="sm">
                                Enter your UID to add your profile. If it's already on Inter-Knot, you can search by nickname too.
                            </Text>
                        </Popover.Dropdown>
                        <Popover.Target>
                            <ActionIcon h={28} w={28} variant="light" aria-label="How search works">
                                <IconQuestionMark size="1rem" />
                            </ActionIcon>
                        </Popover.Target>
                    </Popover>
                </Group>
                <Group gap="xs" align="center" justify="center" mt="md">
                    <TextInput
                        placeholder="Enter UID / Nickname..."
                        onKeyUp={(event) => {
                           if (event.key === "Enter") onSubmit()
                        }}
                        value={value}
                        error={error}
                        maxLength={32}
                        onChange={(event) => {
                           const val = event.currentTarget.value
                           if (val.length >= 32) {
                               setError("Input is too long")
                               return
                           }
                           setError("")
                           setValue(val)
                        }}
                        rightSectionPointerEvents="all"
                        leftSection={<IconSearch />}
                        rightSection={
                            <CloseButton
                               aria-label="Clear input"
                                onClick={() => setValue("")}
                                style={{ display: value ? undefined : "none" }} />
                        }
                    />
                    <ActionIcon variant="filled" disabled={loading} onClick={onSubmit}>
                        {loading ? <Loader /> : <IconSend2 />}
                    </ActionIcon>
                </Group>
            </Card.Section>
        </Card>
    )
}