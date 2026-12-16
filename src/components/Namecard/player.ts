import { loadNamecardBundle, withTextureImages } from "./bundle"
import { Renderer } from "./renderer"
import { Scene } from "./scene"
import type { NamecardData, Vec2, ViewBox } from "./types"

/** To limit the GPU load on dense screens, canvas pixels 
 * per CSS px are limited to this value */
const MAX_PIXEL_RATIO = 2

export interface PlayerOptions {
    /**
     * The part of the card to show. 
     * 
     * @default .staticView
     */
    view?: ViewBox
    /** Called after the first frame is drawn */
    onFirstFrame?: () => void
    /** Called when the browser drops the WebGL context */
    onContextLost?: () => void
}

/**
 * Downloads the bundle of card `id` and creates a player for it
 * 
 * @param canvas Canvas to attach the player to
 * @param id Namecard ID
 * @param options Player options
 * @param signal Cancellation token
 */
export async function createNamecardPlayer(canvas: HTMLCanvasElement, id: number, 
    options: PlayerOptions = {}, signal?: AbortSignal): Promise<NamecardPlayer> {
    const bundle = await loadNamecardBundle(id)
    return withTextureImages(bundle.textures, (images) => {
        signal?.throwIfAborted()
        return new NamecardPlayer(canvas, bundle.card, images, options)
    })
}

/**
 * Plays an animated namecard on a canvas
 * 
 * @tutorial Call `resize()` after creation and whenever the canvas
 * size changes as nothing is drawn before the first `resize()`
 */
export class NamecardPlayer {
    private readonly canvas: HTMLCanvasElement
    private readonly card: NamecardData
    private readonly options: PlayerOptions
    private readonly renderer: Renderer
    private readonly scene: Scene
    private view: ViewBox | null = null
    private time = 0
    private frameRequest: number | null = null
    private lastFrameTimestamp = 0
    private hasDrawn = false
    private contextLost = false

    /** @throws when WebGL2 is not available or the shaders do not compile */
    constructor(canvas: HTMLCanvasElement, card: NamecardData, images: HTMLImageElement[], options: PlayerOptions = {}) {
        const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" })
        if (!gl) throw new Error("WebGL2 is not available")
        this.canvas = canvas
        this.card = card
        this.options = options
        this.renderer = new Renderer(gl, card, images)
        this.scene = new Scene(card, this.renderer.textureSizes)
        canvas.addEventListener("webglcontextlost", this.handleContextLost)
    }

    get playing(): boolean {
        return this.frameRequest !== null
    }

    play() {
        if (this.playing || this.contextLost) return
        this.lastFrameTimestamp = performance.now()
        this.frameRequest = requestAnimationFrame(this.advance)
    }

    pause() {
        if (this.frameRequest !== null) cancelAnimationFrame(this.frameRequest)
        this.frameRequest = null
    }

    /** Shows the frame at `time` (seconds) */
    seek(time: number) {
        this.time = time
        this.draw()
    }

    /** Matches the canvas resolution and the visible part of the card to the canvas' CSS box */
    resize() {
        const { clientWidth, clientHeight } = this.canvas
        if (clientWidth === 0 || clientHeight === 0) return
        const pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
        const width = Math.round(clientWidth * pixelRatio)
        const height = Math.round(clientHeight * pixelRatio)
        if (this.canvas.width !== width) this.canvas.width = width
        if (this.canvas.height !== height) this.canvas.height = height
        this.view = coverView(this.options.view ?? this.card.staticView, clientWidth, clientHeight, objectPosition(this.canvas))
        // A new canvas size clears the canvas, so draw at once
        this.draw()
    }

    /** Stops the player and releases its WebGL context */
    dispose() {
        this.pause()
        this.canvas.removeEventListener("webglcontextlost", this.handleContextLost)
        this.canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext()
    }

    private readonly advance = (timestamp: number) => {
        const elapsed = Math.max(timestamp - this.lastFrameTimestamp, 0) / 1000
        this.lastFrameTimestamp = timestamp
        const time = this.time + elapsed
        this.time = this.card.loop ? time % this.card.duration : Math.min(time, this.card.duration)
        this.draw()
        this.frameRequest = requestAnimationFrame(this.advance)
    }

    private draw() {
        if (!this.view || this.contextLost) return
        const pixelsPerUnit = this.canvas.width / this.view[2]
        this.renderer.render(this.scene.drawCommands(this.time), {
            view: this.view,
            time: this.time,
            screenPixelScale: this.card.gamePixelsPerUnit ? pixelsPerUnit / this.card.gamePixelsPerUnit : 1,
        })
        if (!this.hasDrawn) {
            this.hasDrawn = true
            this.options.onFirstFrame?.()
        }
    }

    private readonly handleContextLost = (event: Event) => {
        event.preventDefault()
        this.contextLost = true
        this.pause()
        this.options.onContextLost?.()
    }
}

/**
 * The part of `box` that is visible in an element of width * height when the box covers the element
 * like `background-size: cover`
 */
export function coverView(box: ViewBox, width: number, height: number, position: Vec2): ViewBox {
    const [boxX, boxY, boxWidth, boxHeight] = box
    const scale = Math.max(width / boxWidth, height / boxHeight)
    const viewWidth = width / scale
    const viewHeight = height / scale
    const viewX = boxX + (boxWidth - viewWidth) * position[0]
    // CSS positions count from the top, card coordinates from the bottom
    const viewTop = boxY + boxHeight - (boxHeight - viewHeight) * position[1]
    return [viewX, viewTop - viewHeight, viewWidth, viewHeight]
}

/** 
 * @returns The element's CSS object-position, as fractions
 * 
 * Only percentages are read, other values count as `50%` 
 */
function objectPosition(element: Element): Vec2 {
    const [x, y] = getComputedStyle(element).objectPosition.split(" ")
    const fraction = (value: string | undefined) => (value?.endsWith("%") ? parseFloat(value) / 100 : 0.5)
    return [fraction(x), fraction(y)]
}
