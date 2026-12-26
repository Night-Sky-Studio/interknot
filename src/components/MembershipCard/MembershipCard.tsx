import React from "react"
import "./MembershipCard.css"
import star from "@assets/star.svg"
import dracaene from "@assets/dracaene.png"
import { Group, Title, Image } from "@mantine/core"

export default function MembershipCard(): React.ReactElement {
    return (<>
        <div className="membership-card">
            <div className="mm-card-top">
                <Group className="mm-card-title" gap="xs">
                    <Image src={star} h="50%" />
                    <Title order={3}>Giveaway</Title>
                </Group>
                <Image className="mm-card-image" src={dracaene} w="50%" />
                <div className="mm-card-tearline" />
            </div>

            

            <div className="mm-card-bottom">
                <Image className="mm-card-image" src={dracaene} w="50%" alt="" aria-hidden />
                <Group className="mm-card-slogan" gap="6px">
                    <Title order={6}>@ </Title>
                    <Title order={6}>INTER-KNOT - THE PROXY NETWORK</Title>
                </Group>
                <div className="mm-card-tearline" />
            </div>
        </div>
    </>)
}