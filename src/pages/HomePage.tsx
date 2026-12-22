import { Title, Text, UnstyledButton, Stack, Alert, Group, Image } from "@mantine/core"
import React, { useState } from "react"
import PlayerSearch from "@components/PlayerSearch"
import { UserHeaderMemoized } from "@components/UserHeader/UserHeader"
import { useNavigate } from "react-router"
import { ProfileInfo } from "@interknot/types"
import { IconInfoCircle } from "@tabler/icons-react"
import { useBackend } from "@components/BackendProvider"
import "./styles/HomePage.css"
import fairy from "@assets/fairy.png"
import { NewsFeedMemoized } from "@components/NewsFeed/NewsFeed"
import { getErrorString } from "@/localization/Localization"

export default function HomePage(): React.ReactElement {
    const navigate = useNavigate()
    const { state: backend } = useBackend()

    const [users, setUsers] = useState<ProfileInfo[]>([])

    return (<>
        <title>Inter-Knot - Zenless Zone Zero Leaderboards</title>
        <section>
            <Title order={1}>Welcome to Inter-Knot</Title>
            <Text>A place for proxies to share their agents' builds and compare their drive discs.</Text>
          
            {backend?.error &&
                <Alert variant="light" color="red" title="Inter-knot data server is unavailable" 
                icon={<IconInfoCircle />} data-nosnippet>
                    <Group mb="md">
                        <Image src={fairy} h="64px" alt="Fairy" />
                        <Text fs="italic">Either we forgot to pay our electricity bills or there's something wrong with your internet connection...</Text>
                    </Group>
                    <Text ff="monospace">{getErrorString(backend.error.status)}: {backend.error.message}</Text>
                </Alert>
            }
            <PlayerSearch search={(response) => {
                setUsers(response)
            }} />
            {users.length !== 0 && <Stack mb="2rem">
                {
                    users.map(u => {
                        return (
                            <UnstyledButton key={u.Uid} component="a" className="profile-button"
                                href={`/profile/${u.Uid}`}
                                onClick={(e) => {
                                    e.preventDefault()
                                    e.stopPropagation()
                                    navigate(`/profile/${u.Uid}`)
                                }}>
                                <UserHeaderMemoized user={u} />
                            </UnstyledButton>
                        )
                    })
                }
            </Stack>}
            <NewsFeedMemoized />
        </section>
    </>)
}