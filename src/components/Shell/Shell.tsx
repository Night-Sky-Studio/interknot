import {
    ActionIcon,
    AppShell,
    Button,
    Container,
    Flex,
    Group,
    Title,
    Text,
    Image,
    Anchor,
    Tabs,
    Modal,
    Stack,
    Burger,
    NavLink,
    Tooltip,
    Alert,
    Avatar,
    Divider,
    useMantineTheme,
    ScrollArea,
    Affix,
    Menu,
    Center,
} from '@mantine/core'
import { IconAlertTriangle, IconBrandDiscordFilled, IconBrandGithubFilled, IconBrandPatreonFilled, IconBrandTwitterFilled, IconBugFilled, IconClearAll, IconInputX, IconSettings, IconSkull, IconStarFilled, IconTrophyFilled, IconUsers, IconX } from '@tabler/icons-react'
import { Outlet, useLocation, useNavigate, useParams } from 'react-router'
import React, { useEffect, useState, useMemo, useRef } from "react"
import { ProfileInfo } from "@interknot/types"
import "./Shell.css"
import enkaImg from "@assets/Enka.svg"
import { useDisclosure, useLocalStorage } from '@mantine/hooks'
import InterknotLogo from "@icons/Interknot"
import { useContextMenu } from 'mantine-contextmenu'
import { getDiscordAuthUrl } from '@/api/discord'
import AccountButton from '../AccountButton/AccountButton'
import { useBackend } from "@components/BackendProvider.tsx"
import { FeedbackFormModal } from '../FeedbackFormModal'
import { MaintenanceModal } from '../MaintenanceModal'
import { useQueryParams } from '@/hooks/useQueryParams'
import { useAsync } from 'react-use'
import { getStatus } from '@api/status'

export default function Shell(): React.ReactElement {
    const theme = useMantineTheme()
    const { showContextMenu } = useContextMenu()

    const navigate = useNavigate()
    const location = useLocation()
    const { uid } = useParams()
    const [{ mode }] = useQueryParams()

    const [users, setSavedUsers] = useLocalStorage<ProfileInfo[]>({ key: "savedUsers", defaultValue: [] })
    const [selectedUser, setSelectedUser] = useState(uid ?? "")
    const [favoriteUsers, setFavoriteUsers] = useLocalStorage<number[]>({ key: "favoriteUsers", defaultValue: [] })

    useEffect(() => {
        if (users.length > 0 && favoriteUsers.length > 0) {
            const currentUsers = [...users]
            const favUsers: ProfileInfo[] = []
            const nonFavUsers: ProfileInfo[] = []

            currentUsers.forEach(user => {
                if (favoriteUsers.includes(user.Uid)) {
                    favUsers.push(user)
                } else {
                    nonFavUsers.push(user)
                }
            })

            favUsers.sort((a, b) =>
                favoriteUsers.indexOf(a.Uid) - favoriteUsers.indexOf(b.Uid))

            setSavedUsers([...favUsers, ...nonFavUsers])
        }
    }, [favoriteUsers, users.length])

    useEffect(() => {
        setSelectedUser(uid ?? "")
    }, [uid])

    const [navBarOpened, { toggle }] = useDisclosure(false)
    // The header is sticky, so its distance from the viewport top depends on scroll position
    // (e.g. the maintenance banner may still be visible). The aside is fixed, so it has to be
    // placed under the header's current bottom edge. Page scroll is locked while the aside
    // is open, so measuring once on open is enough.
    const headerRef = useRef<HTMLElement>(null)
    const [asideTop, setAsideTop] = useState<number>()
    const [loginModalOpened, { open: openLoginModal, close: closeLoginModal }] = useDisclosure(false)
    const [creditsModalOpened, { open: openCreditsModal, close: closeCreditsModal }] = useDisclosure(false)
    const [feedbackModalOpened, { open: openFeedbackModal, close: closeFeedbackModal }] = useDisclosure(false)
    const [maintenanceModalOpened, { open: openMaintenanceModal, close: closeMaintenanceModal }] = useDisclosure(false)

    useEffect(() => {
        const previous = document.body.style.overflow
        if (navBarOpened) {
            document.body.style.overflow = 'hidden'
        }
        return () => {
            document.body.style.overflow = previous
        }
    }, [navBarOpened])

    // FIXME: better backend state management
    const { state } = useBackend()
    const doroMode = useMemo(() => (state?.data?.events?.doro?.length ?? 0) > 0,
        [state?.data?.events?.doro?.length])

    const { value: status } = useAsync(getStatus, [])
    const maintenance = useMemo(() => status?.upcomingMaintenance?.[0], [status])

    return (<>
        <Modal opened={loginModalOpened} onClose={closeLoginModal}
            withCloseButton={true}
            closeOnClickOutside={true}
            closeOnEscape={true} centered
            data-nosnippet title="Log in">
            <Stack>
                <Text>Select authentication method</Text>
                <Group grow>
                    <ActionIcon component="a" variant="filled" h={96} color="#5865f2"
                        href={getDiscordAuthUrl()}>
                        <Stack gap="0" align="center">
                            <IconBrandDiscordFilled size="32px" />
                            <Title order={4}>Discord</Title>
                        </Stack>
                    </ActionIcon>
                    <Tooltip label="Coming soon!" position="top" withArrow>
                        <ActionIcon component="a" variant="subtle" h={96} disabled>
                            <Stack gap="0" align="center">
                                <IconBrandPatreonFilled size="32px" />
                                <Title order={4}>Patreon</Title>
                            </Stack>
                        </ActionIcon>
                    </Tooltip>
                </Group>
            </Stack>
        </Modal>

        <Modal.Root opened={creditsModalOpened} onClose={closeCreditsModal}
            closeOnClickOutside={true}
            closeOnEscape={true} centered size="xl" data-nosnippet>
            <Modal.Overlay />
            <Modal.Content>
                <Modal.Header>
                    <Group justify="space-between" w="100%" mr="md">
                        <Group>
                            <InterknotLogo height={48} />
                            <Title order={2}>Inter-Knot</Title>
                        </Group>
                        <Text inline fs="italic">Zenless Zone Zero leaderboards project</Text>
                    </Group>
                    <Modal.CloseButton />
                </Modal.Header>
                <Modal.Body>
                    <Stack gap="xl" mt="xl">
                        <Group w="100%" justify="center">
                            <Avatar src="https://avatars.githubusercontent.com/u/42270214" alt="Lily Stilson" size="lg" />
                            <Stack gap="0">
                                <Anchor href="https://github.com/LilyStilson" target="_blank" c="gray">
                                    <Title order={2}>Lily Stilson</Title>
                                </Anchor>
                                <Text c="dimmed" fz="lg">Main developer and maintainer</Text>
                            </Stack>
                        </Group>
                        <Divider w="100%" />
                        <Flex gap="xl" wrap="wrap" justify="center">
                            <Group maw="50%" wrap="nowrap">
                                <Avatar src="https://avatars.githubusercontent.com/u/55695564" alt="Eil RoviSoft" size="lg" />
                                <Stack gap="0">
                                    <Anchor href="https://github.com/EilRoviSoft" target="_blank" c="gray">
                                        <Title order={3}>Eil RoviSoft</Title>
                                    </Anchor>
                                    <Text c="dimmed">Technical support, backend provider and initial DMG Calculator design</Text>
                                </Stack>
                            </Group>

                            <Group>
                                <Avatar src="https://cdn.discordapp.com/avatars/591202875539980289/e078dee4b57e25f7d29bc0f1dc7ec93b.webp?size=256" alt="Fresh Sun" size="lg" />
                                <Stack gap="0">
                                    <Anchor href="/profile/1500008141" target="_blank" c="gray" onClick={(e) => {
                                        e.preventDefault()
                                        closeCreditsModal()
                                        navigate("/profile/1500008141")
                                    }}>
                                        <Title order={3}>Fresh Sun</Title>
                                    </Anchor>
                                    <Text c="dimmed">(A)moral support, Discord server keeper</Text>
                                </Stack>
                            </Group>

                            <Group>
                                <Avatar src="https://cdn.interknot.space/aprilfools/ui/zzz/IconRoleCircle49.png" alt="HuLiNa" size="lg" />
                                <Stack gap="0">
                                    <Anchor href="https://drive.google.com/drive/folders/1WACFDi3Azj_Cvivv5-kUQBYIkFiJo0GE" target="_blank" c="gray">
                                        <Title order={3}>HuLiNa</Title>
                                    </Anchor>
                                    <Text c="dimmed">Doro artwork</Text>
                                </Stack>
                            </Group>
                        </Flex>
                        <Divider />
                        <Stack align="center" gap="xs">
                            <Title order={2} mb="md">Special thanks to</Title>
                            <Flex gap="xl" wrap="wrap" justify="center">
                                <Group maw="50%" wrap="nowrap">
                                    <Avatar src="https://cdn.enka.network/avatars/9f1dce829b2bf1192a4623eff954d9d4/3c907032fd8d9abc114cb2d108839358.png" alt="Algoinde" size="lg" />
                                    <Stack gap="0">
                                        <Anchor href="https://enka.network/u/Algoinde" target="_blank" c="gray">
                                            <Title order={3}>Algoinde</Title>
                                        </Anchor>
                                        <Text c="dimmed">Enka.Network, technical support</Text>
                                    </Stack>
                                </Group>

                                <Group maw="50%" wrap="nowrap">
                                    <Avatar src="https://avatars.githubusercontent.com/u/26521952" alt="Mimee" size="lg" />
                                    <Stack gap="0">
                                        <Anchor href="https://github.com/Peacerekam" target="_blank" c="gray">
                                            <Title order={3}>Mimee</Title>
                                        </Anchor>
                                        <Text c="dimmed">Akasha.cv, inspiration, backend support</Text>
                                    </Stack>
                                </Group>

                                <Group maw="50%" wrap="nowrap">
                                    <Avatar src="https://cdn.discordapp.com/avatars/445184256914751488/061b8ddc00616a86574405fb44ec3129.webp?size=128" alt="Soh" size="lg" />
                                    <Stack gap="0">
                                        <Title order={3}>Soh</Title>
                                        <Text c="dimmed">DMG Calculation verification</Text>
                                    </Stack>
                                </Group>
                            </Flex>
                        </Stack>
                        <Divider />
                        <Text fs="italic" ta="center">Welcome to New Eridu - where humanity rises anew!</Text>
                    </Stack>
                </Modal.Body>
            </Modal.Content>
        </Modal.Root>

        <FeedbackFormModal opened={feedbackModalOpened} onClose={closeFeedbackModal} />

        <MaintenanceModal maintenance={maintenance} opened={maintenanceModalOpened} onClose={closeMaintenanceModal} />

        { maintenance && <Alert p="0" color="blue" radius="0">
            <Center>
                <IconAlertTriangle style={{ flexShrink: 0, margin: "0 12px" }} />
                <Group justify="center" wrap="wrap" gap="0">
                    <Text mx="md">Upcoming maintenance: <b>{maintenance.title}</b></Text>
                    <Text mx="md">{new Date(maintenance.startsAt).toLocaleString()}</Text>
                    <Button variant="transparent" size="xs" onClick={openMaintenanceModal}>Learn more</Button>
                </Group>
            </Center>
        </Alert> }

        <AppShell header={{ height: 60 }} aside={{
            width: 500,
            breakpoint: "md",
            collapsed: { desktop: true, mobile: !navBarOpened }
        }} padding="md">
            {/* Sticky instead of fixed: the header stays in normal flow below the maintenance
                banner, then sticks to the top once the banner scrolls away. */}
            <AppShell.Header ref={headerRef} pos="static">
                <Container size="1600px" h="100%" mt="0">    
                    <Flex h="100%" justify="space-between" align="center">
                        <Group gap="0" wrap="nowrap">
                            <Button variant="transparent" component="a" href="/" onClick={(evt) => {
                                evt.preventDefault()
                                navigate("/")
                            }}><Group gap="8px" wrap="nowrap">
                                    <InterknotLogo height="38px" />
                                    <Title>Inter-Knot</Title>
                                </Group>
                            </Button>
                            <Group ml="sm" className="header-buttons" gap="0.25rem">
                                <Menu trigger="hover" disabled={mode !== "debug"} position="bottom-start">
                                    <Menu.Target>
                                        <Button size="xs"
                                            component="a" href="/leaderboards"
                                            variant={location.pathname.includes("leaderboards") ? "filled" : "subtle"}
                                            onClick={(evt) => {
                                                evt.preventDefault()
                                                navigate("/leaderboards")
                                            }}>Leaderboards</Button>
                                    </Menu.Target>
                                    <Menu.Dropdown>
                                        <Menu.Item leftSection={<IconSkull />}
                                            component="a" href="/leaderboards/assault"
                                            onClick={(e) => {
                                                e.preventDefault()
                                                navigate("/leaderboards/assault")
                                            }}>
                                            Deadly Assault Leaderboards
                                        </Menu.Item>
                                    </Menu.Dropdown>
                                </Menu>
                                <Button size="xs"
                                    component="a" href="/builds"
                                    variant={location.pathname.includes("builds") ? "filled" : "subtle"}
                                    onClick={(evt) => {
                                        evt.preventDefault()
                                        navigate("/builds")
                                    }}>Builds</Button>
                            </Group>
                        </Group>
                        <Burger opened={navBarOpened} onClick={() => {
                            if (!navBarOpened) setAsideTop(headerRef.current?.getBoundingClientRect().bottom)
                            toggle()
                        }} hiddenFrom="md" size="sm" />
                        <Group className="header-buttons" gap="xs">
                            <Button leftSection={<IconSettings />} onClick={() => navigate("/settings")}>Settings</Button>
                            <Tooltip label="Coming Soon!">
                                <ActionIcon disabled><IconBrandPatreonFilled /></ActionIcon>
                            </Tooltip>
                            <Tooltip label="Twitter">
                                <ActionIcon component="a" href="https://x.com/interknotspace" target="_blank"><IconBrandTwitterFilled /></ActionIcon>
                            </Tooltip>
                            <Tooltip label="Discord">
                                <ActionIcon component="a" href="https://discord.gg/hFNheySRQD" target="_blank"><IconBrandDiscordFilled /></ActionIcon>
                            </Tooltip>
                            <Tooltip label="Github">
                                <ActionIcon component="a" href="https://github.com/Night-Sky-Studio/interknot" target="_blank"><IconBrandGithubFilled /></ActionIcon>
                            </Tooltip>
                            <AccountButton loginClick={openLoginModal} />
                        </Group>
                    </Flex>
                </Container>
            </AppShell.Header>

            <AppShell.Aside style={asideTop !== undefined
                ? { top: asideTop, height: `calc(100dvh - ${asideTop}px)` }
                : undefined}>
                <ScrollArea>
                    <AccountButton variant="navlink" loginClick={openLoginModal}
                        onAccountModalClose={toggle}/>
                    <NavLink label="Settings" leftSection={<IconSettings />} onClick={() => {
                        navigate("/settings")
                        toggle()
                    }} />

                    <Title m="sm" order={4}>Navigation</Title>
                    <NavLink label="Leaderboards" leftSection={<IconTrophyFilled />}
                        variant="filled"
                        autoContrast
                        active={location.pathname.includes("leaderboards") 
                            && !location.pathname.includes("assault")}
                        onClick={() => {
                            navigate("/leaderboards")
                            toggle()
                        }} />
                    { mode === "debug" &&
                        <NavLink label="Deadly Assault Leaderboards" leftSection={<IconSkull />}
                            variant="filled"
                            autoContrast pl="xl"
                            active={location.pathname.includes("assault")}
                            onClick={() => {
                                navigate("/leaderboards/assault")
                                toggle()
                            }} />
                    }
                    <NavLink label="Builds" leftSection={<IconUsers />}
                        variant="filled"
                        autoContrast
                        active={location.pathname.includes("builds")}
                        onClick={() => {
                            navigate("/builds")
                            toggle()
                        }} />

                    {users.length !== 0 && <>
                        <Title m="sm" order={4}>Users</Title>
                        {
                            users.map(u => <NavLink key={u.Uid} label={u.Nickname}
                                variant="filled"
                                autoContrast
                                leftSection={favoriteUsers.includes(u.Uid) ? <IconStarFilled size="16px" /> : undefined}
                                active={`${u.Uid}` === selectedUser}
                                onClick={() => {
                                    navigate(`/profile/${u.Uid}`)
                                    toggle()
                                }} />)
                        }
                    </>
                    }

                    <Title m="sm" order={4}>Links</Title>
                    <NavLink label="Patreon" disabled leftSection={<IconBrandPatreonFilled />} />
                    <NavLink label="Twitter" leftSection={<IconBrandTwitterFilled />} href="https://x.com/interknotspace" target="_blank" />
                    <NavLink label="Discord" leftSection={<IconBrandDiscordFilled />} href="https://discord.gg/hFNheySRQD" target="_blank" />
                    <NavLink label="Github" leftSection={<IconBrandGithubFilled />} href="https://github.com/Night-Sky-Studio/interknot" target="_blank" />
                </ScrollArea>
            </AppShell.Aside>

            {/* The header is in normal flow now, so Main must not reserve space for it */}
            <AppShell.Main pt="md">
                <Container size="1600px">
                    { mode == "debug" && 
                        <Affix position={{ bottom: 20, right: 20 }}>
                            <Tooltip label="Report a problem">
                                <ActionIcon size="xl" onClick={openFeedbackModal}>
                                    <IconBugFilled />
                                </ActionIcon>
                            </Tooltip>
                        </Affix>
                    }
                    {
                        doroMode && <Alert variant="light" color="blue" mb="md"
                            title="A Doro invasion has begun!"
                            icon={<Image src="https://cdn.interknot.space/aprilfools/vivian_doro_rocket.gif"
                                alt="doro" w={32} h={32} />} data-nosnippet>
                            <Text>A weird creature from another world has taken over the Inter-Knot!</Text>
                            <Text>Don't worry, our team of experts is working hard to contain the situation and restore everything back.
                                In the meantime, feel free to explore the site and enjoy the chaos!</Text>
                        </Alert>
                    }
                    {users.length !== 0 &&
                        <Tabs value={selectedUser} onChange={(value) => {
                            navigate(`/profile/${value}`)
                        }} variant="pills" mb="md" onContextMenu={showContextMenu([
                            {
                                key: "closeAll",
                                icon: <IconClearAll />,
                                title: "Close all",
                                onClick: () => {
                                    setSavedUsers([])
                                    setFavoriteUsers([])
                                }
                            },
                            {
                                key: "closeAllUnfavorite",
                                icon: <IconInputX />,
                                title: "Close all unfavorite",
                                onClick: () => {
                                    setSavedUsers(users.filter(u => favoriteUsers.includes(u.Uid)))
                                }
                            }
                        ])}>
                            <Tabs.List className="list" >
                                {
                                    users.map(user => {
                                        if ((user as any).Characters !== undefined) {
                                            setSavedUsers([])
                                            return
                                        }
                                        return <Tabs.Tab key={user.Uid} component="div"
                                            value={user.Uid.toString()}
                                            className="tab"
                                            leftSection={
                                                favoriteUsers.includes(user.Uid)
                                                    ? <IconStarFilled size="20px" color={theme.colors["zzz"][0]} />
                                                    : undefined
                                            }
                                            rightSection={
                                                <ActionIcon variant="transparent" onClick={(event) => {
                                                    event.stopPropagation()
                                                    setSavedUsers(users.filter(u => u.Uid !== user.Uid))
                                                    setFavoriteUsers(favoriteUsers.filter(f => f !== user.Uid))
                                                }}>
                                                    <IconX size="20px" />
                                                </ActionIcon>
                                            }>
                                            {user.Nickname}
                                        </Tabs.Tab>
                                    })
                                }
                            </Tabs.List>
                        </Tabs>
                    }
                    <Outlet />
                </Container>
            </AppShell.Main>

            <AppShell.Footer pos="relative" p="sm">
                <Container size="lg" h="100%">
                    <Flex justify="space-evenly" align="center" wrap="wrap">
                        <Anchor href="https://enka.network" target="_blank">
                            <Image src={enkaImg} alt="Powered by Enka.Network" w={256} />
                        </Anchor>
                        <Text fs="italic">Welcome to New Eridu - where humanity rises anew!</Text>
                        <Stack gap="0" align="end" w={256}>
                            <Anchor c="dimmed" onClick={(e) => {
                                e.preventDefault()
                                navigate("/privacy")
                            }} href="/privacy" target="_blank">
                                Privacy Policy
                            </Anchor>
                            <Anchor c="dimmed" onClick={openCreditsModal}>Credits</Anchor>
                        </Stack>
                    </Flex>
                </Container>
            </AppShell.Footer>
        </AppShell>
    </>)
}