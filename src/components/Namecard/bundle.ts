import { unzipSync, type Unzipped } from "fflate"
import { SUPPORTED_FORMAT, type NamecardData } from "./types"

export const NAMECARDS_URL: string = import.meta.env.VITE_DEV_NAMECARDS_URL ?? "https://cdn.interknot.space/ui/zzz/namecards"

export interface NamecardBundle {
    card: NamecardData
    /** Encoded texture files, in the order of card.textures */
    textures: Blob[]
}

const downloads = new Map<number, Promise<NamecardBundle>>()

export function loadNamecardBundle(id: number): Promise<NamecardBundle> {
    let download = downloads.get(id)
    if (!download) {
        download = downloadBundle(id)
        downloads.set(id, download)
        // Forget a failed download, so that the next attempt tries again
        download.catch(() => downloads.delete(id))
    }
    return download
}

async function downloadBundle(id: number): Promise<NamecardBundle> {
    const response = await fetch(`${NAMECARDS_URL}/${id}`)
    if (!response.ok) throw new Error(`Download failed: HTTP ${response.status}`)
    return parseBundle(new Uint8Array(await response.arrayBuffer()))
}

export function parseBundle(zip: Uint8Array): NamecardBundle {
    const files = unzipSync(zip)
    const card = parseCard(files)
    const textures = card.textures.map(({ file }) => {
        const data = files[`textures/${file}`]
        if (!data) throw new Error(`The bundle has no texture ${file}`)
        const type = file.endsWith(".png") ? "image/png" : "image/webp"
        return new Blob([data as Uint8Array<ArrayBuffer>], { type })
    })
    return { card, textures }
}

function parseCard(files: Unzipped): NamecardData {
    const json = files["card.json"]
    if (!json) throw new Error("The bundle has no card.json")
    const card = JSON.parse(new TextDecoder().decode(json)) as NamecardData
    if (card.format > SUPPORTED_FORMAT) {
        throw new Error(`Bundle format ${card.format} is newer than this player (format ${SUPPORTED_FORMAT})`)
    }
    return card
}

/**
 * Decodes the textures and calls `callback` with the images
 * 
 * @remarks The images are valid only inside of callback, their blob URLs are released after it
 */
export async function withTextureImages<T>(textures: Blob[], callback: (images: HTMLImageElement[]) => T): Promise<T> {
    const urls = textures.map((texture) => URL.createObjectURL(texture))
    try {
        const images = await Promise.all(urls.map(async (url) => {
            const image = new Image()
            image.src = url
            await image.decode()
            return image
        }))
        return callback(images)
    } finally {
        urls.forEach((url) => URL.revokeObjectURL(url))
    }
}
