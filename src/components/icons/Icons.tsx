import React from "react"
import * as Elements from "./elements/index" 
import * as Stats from "./stats/index"
import { Image } from "@mantine/core"

import anomaly from "@assets/icons/spec/anomaly.webp"
import attack from "@assets/icons/spec/attack.webp"
import defense from "@assets/icons/spec/defense.webp"
import stun from "@assets/icons/spec/stun.webp"
import support from "@assets/icons/spec/support.webp"
import rupture from "@assets/icons/spec/rupture.webp"
import armorer from "@assets/icons/spec/armorer.webp"

import b_rarity from "@assets/icons/rarity/ItemRarityB.png"
import a_rarity from "@assets/icons/rarity/ItemRarityA.png"
import s_rarity from "@assets/icons/rarity/ItemRarityS.png"

const ElementTypesMap: Record<string, React.FunctionComponent<React.SVGProps<SVGSVGElement>>> = {
    "Physics": Elements.Physics,
    "Fire": Elements.Fire,
    "Ice": Elements.Ice,
    "Elec": Elements.Elec,
    "Ether": Elements.Ether,
    "FireFrost": Elements.Firefrost,
    "AuricEther": Elements.AuricEther,
    "ZhenZhenAssault": Elements.HonedEdge,
    "Wind": Elements.Wind,
    "Lumen": Elements.Lumiflux,
    "GenesisFlare": Elements.GenesisFlare,

    // textmap
    "ElementIconTitle_Physics": Elements.Physics,
    "ElementIconTitle_Ice": Elements.Ice,
    "ElementIconTitle_Fire": Elements.Fire,
    "ElementIconTitle_FireFrost": Elements.Firefrost,
    "ElementIconTitle_Elec": Elements.Elec,
    "ElementIconTitle_Wind": Elements.Wind,
    "ElementIconTitle_Ether": Elements.Ether,
    "ElementIconTitle_AuricEther": Elements.AuricEther,
    "ElementIconTitle_Lumen": Elements.Lumiflux,
    "ElementIconTitle_GenesisFlare": Elements.GenesisFlare
}

const PropertyTypesMap: Record<number, React.FunctionComponent<React.SVGProps<SVGSVGElement>>> = {
    // Stats
    11101: Stats.Hp, 11102: Stats.Hp, 11103: Stats.Hp,
    12101: Stats.Atk, 12102: Stats.Atk, 12103: Stats.Atk,
    13101: Stats.Def, 13102: Stats.Def, 13103: Stats.Def,
    12201: Stats.Impact, 12202: Stats.Impact, 12203: Stats.Impact,
    20101: Stats.Cr, 20102: Stats.Cr, 20103: Stats.Cr,
    21101: Stats.Cd, 21102: Stats.Cd, 21103: Stats.Cd,
    30501: Stats.Er, 30502: Stats.Er, 30503: Stats.Er,
    31401: Stats.AnomalyMastery, 31402: Stats.AnomalyMastery, 31403: Stats.AnomalyMastery,
    31201: Stats.AnomalyProficiency, 31202: Stats.AnomalyProficiency, 31203: Stats.AnomalyProficiency,
    23101: Stats.PenRatio, 23103: Stats.PenRatio, 23105: Stats.PenRatio,
    23201: Stats.Pen, 23203: Stats.Pen, 23205: Stats.Pen,
    12301: Stats.Sheer, 12303: Stats.Sheer, 12305: Stats.Sheer,
    32001: Stats.Adr, 32003: Stats.Adr, 32005: Stats.Adr,
    21301: Stats.Laceration, 21303: Stats.Laceration,
    32401: Stats.Sharpness, 32402: Stats.Sharpness, 32403: Stats.Sharpness,

    // Elements
    31501: Elements.Physics, 31503: Elements.Physics, 31505: Elements.Physics, 
    31601: Elements.Fire, 31603: Elements.Fire, 31605: Elements.Fire, 
    31701: Elements.Ice, 31703: Elements.Ice, 31705: Elements.Ice, 
    31801: Elements.Elec, 31803: Elements.Elec, 31805: Elements.Elec, 
    31901: Elements.Ether, 31903: Elements.Ether, 31905: Elements.Ether,
    32301: Elements.Wind, 32303: Elements.Wind, 32305: Elements.Wind,
}

interface IZenlessIconProps {
    id?: number
    elementName?: string
    size?: string | number
    color?: string
    className?: string
    style?: React.CSSProperties
}

export function ZenlessIcon({ id, elementName, size, color, className, style }: IZenlessIconProps): React.ReactElement {
    const Icon = id ? PropertyTypesMap[id] : elementName ? ElementTypesMap[elementName] : undefined;
    
    if (!Icon) {
        console.warn(`Icon ${id}${elementName} was not found`)
        return <span>?</span>
    }

    return <Icon width={size} height={size} color={color} className={className} style={style} />;
}

const ProfessionsMap: Record<string, string> = {
    "Anomaly": anomaly,
    "Attack": attack,
    "Defense": defense,
    "Stun": stun,
    "Support": support,
    "Rupture": rupture,
    "Armorer": armorer
}

interface IProfessionIconProps {
    name: string
    size?: number
    h?: string
    w?: string
    style?: React.CSSProperties
    className?: string
}

export function ProfessionIcon({ name, size, h, w, style, className }: IProfessionIconProps): React.ReactElement {
    return (<Image className={className} style={style} h={h ?? (size ?? 16) + "px"} w={w} src={ProfessionsMap[name]} alt={name} />)
}

export function getRarityIcon(rarity: number): string | undefined {
    switch (rarity) {
        case 2: return b_rarity;
        case 3: return a_rarity;
        case 4: return s_rarity;
        default: return undefined
    }
}

const DriveDiscGradientMap: Record<number, string[]> = {
    31000: ["#158754", "#085750"],      // Woodpecker Electro
    31100: ["#787070", "#2e2b2b"],      // Puffer Electro
    31200: ["#765dff", "#2c1e73"],      // Shockstar Disco
    31300: ["#47a386", "#146d52"],      // Freedom Blues
    31400: ["#c6ea35", "#538000"],      // Hormone Punk
    31500: ["#eda217", "#835500"],      // Soul Rock
    31600: ["#34b34a", "#1a5925"],      // Swing Jazz
    31800: ["#ecc217", "#81730d"],      // Chaos Jazz
    31900: ["#f9aa21", "#f77e21", "#f64e21"],    // Proto Punk
    32200: ["#de1b79", "#800f66"],      // Inferno Metal
    32300: ["#57BC4D", "#285623"],      // Chaos Metal
    32400: ["#6a2df4", "#381880"],      // Thunder Metal
    32500: ["#3fd08f", "#132c20"],      // Polar Metal
    32600: ["#e12625", "#460605"],      // Fanged Metal
    32700: ["#59b8ed", "#25b7b6", "#1f77aa"],    // Branch & Blade Song
    32800: ["#9f1011", "#9f1011", "#835500"],    // Astral Voice
    32900: ["#ffca3f", "#ff8200"],      // Shadow Harmony
    33000: ["#9d7cff", "#ad57ff", "#6c48df"], // Phaethon's Melody,
    33100: ["#ddb16e", "#976331"],      // Yunkui Tales 
    33200: ["#a26a06", "#ef9c09"],      // King of the Summit
    33300: ["#ffbf2c", "#ec8b02"],      // Dawn's Bloom
    33400: ["#1aaea3", "#4d53b9"],      // Moonlight Lullaby
    33500: ["#201a11", "#ff8158", "#c35244"],   // White Water Ballad 
    33600: ["#fe6f95", "#ffb4ba"],      // Shining Aria
    33700: ["#1e61b5", "#328ed5"],      // Bunny in Wonderlan
    33800: ["#0707c2", "#6e6eff", "#381ecb"],   // Notes From the Chained
    33900: ["#a7baff", "#435dac"], // Wuthering Salon
    34000: ["#0f141e", "#2c48c3", "#c5b47f"], // The Sky Ablaze
    34100: ["#a388ff", "#ffb3e7", "#91caff"], // Feathered Fate
    34200: ["#131725", "#621b16", "#94744d"], // Thorned Rose
    34300: ["#1a35bb", "#6078ff"], // Monument of the Star
    34400: ["#201518", "#b11e3f"]  // Bloodwing Nocturne
}

export function getDriveDiscGradient(id: number) {
    if (!DriveDiscGradientMap[id]) return "red"
    return `linear-gradient(135deg, ${DriveDiscGradientMap[id].join(",")})`
}