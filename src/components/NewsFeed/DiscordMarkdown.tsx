import type { ComponentProps } from "react"
import type { Image as MdImage, Nodes, Parent, Root, RootContent, Text as MdText } from "mdast"
import type { Components, ExtraProps } from "react-markdown"
import { Image } from "@mantine/core"
import { timeAgoIntl } from "@/time"

// Custom Discord emoji: <:name:id> (static) or <a:name:id> (animated)
const EMOJI_TOKEN = /<(a?):(\w+):(\d+)>/g
const EMOJI_CLASS = "discord-emoji"
// Timestamp in seconds with an optional style: <t:1700000000> or <t:1700000000:R>
const TIMESTAMP_TOKEN = /<t:(-?\d+)(?::([tTdDfFsSR]))?>/g
const TIMESTAMP_CLASS = "discord-timestamp"
const ANY_TOKEN = new RegExp(`${EMOJI_TOKEN.source}|${TIMESTAMP_TOKEN.source}`, "g")
// Discord only enlarges emoji-only messages up to this many emojis
const JUMBO_LIMIT = 30

export function discordEmojiUrl(id: string, animated: boolean): string {
    return `https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "webp"}?size=96`
}

/**
 * discord.js `cleanContent` resolves mentions, but it also turns custom emojis into
 * plain `:name:` text, which loses the emoji id. This puts the original `<:name:id>`
 * tokens from the raw content back into the clean content. The emojis are in the
 * same order in both strings, so we can walk through them in order.
 */
export function restoreCustomEmojis(content: string, cleanContent: string): string {
    let cursor = 0
    let result = ""
    for (const [token, , name] of content.matchAll(EMOJI_TOKEN)) {
        const short = `:${name}:`
        const shortAt = cleanContent.indexOf(short, cursor)
        if (shortAt === -1) continue

        // cleanContent did not rewrite this token (its id pattern only matches 17-19 digits)
        const rawAt = cleanContent.indexOf(token, cursor)
        if (rawAt !== -1 && rawAt < shortAt) {
            result += cleanContent.slice(cursor, rawAt + token.length)
            cursor = rawAt + token.length
            continue
        }

        result += cleanContent.slice(cursor, shortAt) + token
        cursor = shortAt + short.length
    }
    return result + cleanContent.slice(cursor)
}

// Same locale for absolute and relative timestamps
const LOCALE = new Intl.DateTimeFormat().resolvedOptions().locale
const NUMERIC_DATE: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" }

/** Every Discord timestamp style except `R` (relative) */
const TIMESTAMP_STYLES: Record<string, Intl.DateTimeFormatOptions> = {
    t: { timeStyle: "short" },
    T: { timeStyle: "medium" },
    d: NUMERIC_DATE,
    D: { dateStyle: "long" },
    f: { dateStyle: "long", timeStyle: "short" },
    F: { dateStyle: "full", timeStyle: "short" },
    s: { ...NUMERIC_DATE, hour: "numeric", minute: "2-digit" },
    S: { ...NUMERIC_DATE, hour: "numeric", minute: "2-digit", second: "2-digit" }
}

function formatTimestamp(date: Date, style: string): string {
    if (style === "R") return timeAgoIntl(date, LOCALE)
    return new Intl.DateTimeFormat(LOCALE, TIMESTAMP_STYLES[style]).format(date)
}

function emojiNode(name: string, id: string, animated: boolean): MdImage {
    return {
        type: "image",
        url: discordEmojiUrl(id, animated),
        alt: `:${name}:`,
        title: `:${name}:`,
        data: { hProperties: { className: [EMOJI_CLASS] } }
    }
}

/** Text node that renders as `<time>`, or null if the date is out of range */
function timestampNode(seconds: string, style = "f"): MdText | null {
    const date = new Date(Number(seconds) * 1000)
    if (Number.isNaN(date.getTime())) 
        return null
    return {
        type: "text",
        value: formatTimestamp(date, style),
        data: {
            hName: "time",
            hProperties: {
                className: [TIMESTAMP_CLASS],
                dateTime: date.toISOString(),
                title: formatTimestamp(date, "F")
            }
        }
    }
}

function splitText(node: MdText): (MdText | MdImage)[] | null {
    const parts: (MdText | MdImage)[] = []
    let last = 0
    for (const match of node.value.matchAll(ANY_TOKEN)) {
        const [token, animated, name, id, seconds, style] = match
        const replacement = id ? emojiNode(name, id, animated === "a") : timestampNode(seconds, style)
        if (!replacement) continue

        if (match.index > last)
            parts.push({ type: "text", value: node.value.slice(last, match.index) })
        parts.push(replacement)
        last = match.index + token.length
    }
    if (parts.length === 0) 
        return null
    if (last < node.value.length)
        parts.push({ type: "text", value: node.value.slice(last) })
    return parts
}

function replaceTokens(node: Parent) {
    const children = node.children as RootContent[]
    for (let i = 0; i < children.length; i++) {
        const child = children[i]
        if (child.type === "text") {
            const parts = splitText(child)
            if (parts) {
                children.splice(i, 1, ...parts)
                i += parts.length - 1
            }
        } else if ("children" in child) {
            replaceTokens(child)
        }
    }
}

function isEmoji(node: Nodes): node is MdImage {
    const className = node.type === "image" ? node.data?.hProperties?.className : undefined
    return Array.isArray(className) && className.includes(EMOJI_CLASS)
}

/** Discord shows messages that only contain emojis with bigger ("jumbo") emojis */
function markJumbo(tree: Root) {
    const emojis: MdImage[] = []
    for (const block of tree.children) {
        if (block.type !== "paragraph") 
            return
        for (const child of block.children) {
            if (isEmoji(child)) 
                emojis.push(child)
            else if (child.type === "break" || (child.type === "text" && child.value.trim() === "")) 
                continue
            else 
                return
        }
    }
    if (emojis.length === 0 || emojis.length > JUMBO_LIMIT) 
        return
    for (const emoji of emojis)
        emoji.data!.hProperties!.className = [EMOJI_CLASS, "jumbo"]
}

/** Remark plugin that renders Discord custom emoji and timestamp tokens */
export function remarkDiscord() {
    return (tree: Root) => {
        replaceTokens(tree)
        markJumbo(tree)
    }
}

type ImgProps = ComponentProps<"img"> & ExtraProps

/** `img` renderer that shows Discord emojis inline and other images as Mantine images */
function MarkdownImage({ node, className, ...props }: ImgProps) {
    if (className?.split(" ").includes(EMOJI_CLASS))
        return <img className={className} loading="lazy" draggable={false} {...props} />
    return <Image className={className} {...props} />
}

export const discordComponents: Components = { img: MarkdownImage }
