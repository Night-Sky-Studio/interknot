import { useAsync } from "react-use"
import { getNews } from "@api/data"
import { Card, Center, Text, Loader, Title, Stack, Flex, Avatar, Group, Anchor, Image, Modal, BackgroundImage } from "@mantine/core"
import { memo, useMemo, useState } from "react"
import { BelleMessage } from "@interknot/types"
import "./NewsFeed.css"
import { useDisclosure } from "@mantine/hooks"
import { useNavigate } from "react-router"
import { MantineMd } from "@components/MantineMd.tsx"
import { Options } from "react-markdown"
import { discordComponents, remarkDiscord, restoreCustomEmojis } from "./DiscordMarkdown"

const markdownOptions: Options = {
    remarkPlugins: [remarkDiscord],
    components: discordComponents
}

function Message({ msg }: { msg: BelleMessage }) {
    const [opened, { open, close }] = useDisclosure(false)
    const [clickedImageUrl, setClickedImageUrl] = useState<string | null>(null)
    const navigate = useNavigate()

    return (<>
        <Modal.Root opened={opened} onClose={close} centered size="100%" 
            removeScrollProps={{ allowPinchZoom: true }}
            transitionProps={{ transition: "pop" }}>
            <Modal.Overlay />
            <Modal.Content bg="transparent">
                <Center>
                    <Modal.Body p="0" bg="transparent" w="fit-content">
                        {/* <Center> */}
                            <Image h="auto" w="100%" src={clickedImageUrl ?? ""} alt="Clicked" radius="md" />
                        {/* </Center> */}
                    </Modal.Body>
                </Center>
            </Modal.Content>
        </Modal.Root>

        <Card className="discord-msg" mb="md">
            <Flex gap="md">
                <Avatar src={msg.Author.Avatar} alt={msg.Author.Username} radius="xl" />
                <Stack gap="sm" mr="md">
                    <Group>
                        <Anchor href="/user/1500438496" target="_blank"
                            onClick={(evt) => {
                                evt.preventDefault()
                                navigate("/user/1500438496")
                            }} fw={500}>
                            { msg.Author.GlobalName }
                        </Anchor>
                        <Text c="dimmed" size="xs">{new Date(msg.CreatedAt).toUTCString()}</Text>
                    </Group>
                    <MantineMd options={markdownOptions}>
                        { restoreCustomEmojis(msg.Content, msg.CleanContent).replace("@everyone", "").trim() }
                    </MantineMd>
                    <Group>
                        {
                            msg.Attachments.map((attachment, index) => 
                                <Image key={index} h="auto" mah="256px" maw="100%" 
                                    fit="contain"
                                    style={{ cursor: "pointer" }}
                                    onClick={() => {
                                        setClickedImageUrl(attachment.Url)
                                        open()
                                    }} src={attachment.Url} alt={attachment.Id} radius="md" />
                            )
                        }
                    </Group>
                </Stack>
            </Flex>
        </Card>
    </>)
}

export default function NewsFeed() {
    const { value, loading, error } = useAsync(getNews, [])
    const news = useMemo(() => value?.data ?? [], [value])

    return (
        <BackgroundImage radius="md"
            src="https://enka.network/img/zzz_backdrop.jpg">
            <Card className="news-feed" bg="rgba(0 0 0 / 0.5)" style={{ backdropFilter: "blur(4px)" }} shadow="md">
                <Card.Section pb="md" m="sm" style={{ borderBottom: "1px solid #e0e0e0" }}>
                    <Group align="center">
                        <Title order={2} pr="md" c="white" style={{ borderRight: "1px solid #e0e0e0" }}>News</Title>
                        <Text c="dimmed" size="sm">fetched via Discord</Text>
                    </Group>
                </Card.Section>
                <Card.Section h="720px" style={{ overflowY: "auto" }}>
                    {
                        loading && <Center><Loader /></Center>
                    }
                    {
                        news && <Stack ml="lg" mr="md" gap="0">
                            {
                                news.map(msg => <Message key={msg.Id} msg={msg} />)
                            }
                        </Stack>
                    }
                    {
                        error && <Center><Text>{error.message}</Text></Center>
                    }
                </Card.Section>
            </Card>
        </BackgroundImage>
    )
}

export const NewsFeedMemoized = memo(NewsFeed)