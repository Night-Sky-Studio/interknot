import { url } from "@interknot/types"
import { StatusPage } from "./status.types"

const STATUS_BASE_URL = "https://solidping.interknot.space"

const ORG = "default"
const STATUS_PAGE = "interknot"

export async function getStatus(): Promise<StatusPage> {
    return await fetch(url({
        base: STATUS_BASE_URL,
        path: `/api/v1/status-pages/${ORG}/${STATUS_PAGE}`
    })).then(r => r.json())
}