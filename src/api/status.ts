import { url } from "@interknot/types"
import { SummaryDto } from "./status.types"

const STATUS_BASE_URL = "https://status.interknot.space"

export async function getStatus(): Promise<SummaryDto> {
    return await fetch(url({
        base: STATUS_BASE_URL,
        path: "/api/v1/summary"
    })).then(r => r.json())
}