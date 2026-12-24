import { useEffect, useRef, useState } from "react"
import { useReducedMotion } from "@mantine/hooks"
import type { NamecardPlayer } from "./player"
import "./Namecard.css"

export const animatedNamecards: Record<number, "canvas"> = {
    3301017: "canvas",
    3301027: "canvas",
    3301036: "canvas",
}

export const staticImages: Record<string, number> = {
    "ImgCardEvent15": 3301017,
    "ImgCardEvent23": 3301027,
    "ImgCardEvent32": 3301036,
}

export function namecardIdFromUrl(url: string | undefined): number | undefined {
    const name = url?.split("/").pop()?.replace(/\.\w+$/, "")
    return name ? staticImages[name] : undefined
}

export function hasAnimatedNamecard(id: number | undefined): id is number {
    return id != null && id in animatedNamecards
}

/**
 * Animated namecard
 * 
 * Nothing is rendered when the card has no animated version, 
 * when the visitor prefers reduced motion, or on an error
 */
export function Namecard({ id }: { id: number }) {
    const reduceMotion = useReducedMotion()
    if (!hasAnimatedNamecard(id) || reduceMotion) return null
    return <NamecardCanvas key={id} id={id} />
}

function NamecardCanvas({ id }: { id: number }) {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        let player: NamecardPlayer | null = null
        let onScreen = false

        // In development, React StrictMode mounts the component twice with the same <canvas>. A canvas has
        // only one WebGL context, so the first mount must not create a player (its dispose() would
        // destroy the context of the second one)
        const abort = new AbortController()

        // Play only while the canvas is on screen and the tab is visible.
        const updatePlayback = () => {
            if (onScreen && document.visibilityState === "visible") {
                player?.play()
            } else { 
                player?.pause()
            }
        }
        const intersectionObserver = new IntersectionObserver((entries) => {
            onScreen = entries[entries.length - 1].isIntersecting
            updatePlayback()
        })
        const resizeObserver = new ResizeObserver(() => player?.resize())
        document.addEventListener("visibilitychange", updatePlayback)

        // The player code and the unzip library load only when an animated card is shown.
        import("./player")
            .then(({ createNamecardPlayer }) => createNamecardPlayer(canvas, id, {
                onFirstFrame: () => setIsVisible(true),
                onContextLost: () => setIsVisible(false),
            }, abort.signal))
            .then((created) => {
                player = created
                player.resize()
                intersectionObserver.observe(canvas)
                resizeObserver.observe(canvas)
            })
            .catch((error) => {
                if (!abort.signal.aborted) {
                    console.warn(`Animated namecard ${id} is not available:`, error)
                }
            })

        return () => {
            abort.abort()
            intersectionObserver.disconnect()
            resizeObserver.disconnect()
            document.removeEventListener("visibilitychange", updatePlayback)
            player?.dispose()
        }
    }, [id])

    return <canvas ref={canvasRef} className="namecard-canvas" data-visible={isVisible || undefined} aria-hidden />
}
