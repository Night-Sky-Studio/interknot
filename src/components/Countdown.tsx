import { useCountdown } from "@mantine/hooks"
import { formatTime } from "@/time"

export interface ICountdownProps {
    /** Moment to count down to. Do not use together with `countStart`. */
    targetDate?: Date | number | string
    /** Duration to count down from, in milliseconds */
    countStart?: number
    onComplete?: () => void
}

export default function Countdown({ targetDate, countStart, onComplete }: ICountdownProps) {
    const { count } = useCountdown({ targetDate, countStart, autoStart: true, onComplete })
    return <>{formatTime(count)}</>
}
