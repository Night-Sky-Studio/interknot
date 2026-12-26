import React from "react"
import "./MembershipCard.css"
import star from "@assets/star.svg"
import { Group, Title, Image } from "@mantine/core"

export default function MembershipCard(): React.ReactElement {
    return (<>
        <div className="membership-card">
            <div className="mm-card-top">
                <Group className="mm-card-title" gap="xs">
                    <Image src={star} h="50%" />
                    <Title order={3}>Giveaway</Title>
                </Group>
                <div className="mm-card-tearline" />
            </div>
            <div className="mm-card-bottom">
                <Group className="mm-card-slogan" gap="6px">
                    <Title order={6}>@ </Title>
                    <Title order={6}>INTER-KNOT - THE PROXY NETWORK</Title>
                </Group>
                <div className="mm-card-tearline" />
            </div>
        </div>
    </>)
}