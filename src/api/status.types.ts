export interface StatusPage {
  uid: string
  name: string
  slug: string
  visibility: string
  isDefault: boolean
  enabled: boolean
  showAvailability: boolean
  showResponseTime: boolean
  historyDays: number
  historyPeriod: string
  autoPublish: boolean
  autoPublishDelaySeconds: number
  autoResolve: string
  publishDegraded: boolean
  hideBranding: boolean
  logoUrl: string
  faviconUrl: string
  customCss: string
  sections: Section[]
  createdAt: string
  settings: Settings
  availabilityThresholds: AvailabilityThresholds
  overallStatus: string
  statusCounts: StatusCounts
  upcomingMaintenance: UpcomingMaintenance[]
  overallAvailabilityPct: number
}

export interface Section {
  uid: string
  name: string
  slug: string
  position: number
  resources: Resource[]
  createdAt: string
}

export interface Resource {
  uid: string
  checkUid: string
  position: number
  check: Check
  availability: Availability
  createdAt: string
}

export interface Check {
  name: string
  type: string
  status: string
  inMaintenance: boolean
  statusChangedAt: string
}

export interface Availability {
  overallAvailabilityPct: number
  dailyAvailability: DailyAvailability[]
  period: string
  bucketUnit: string
}

export interface DailyAvailability {
  date: string
  time: string
  availabilityPct: number
  status: string
  coveragePct?: number
}

export interface Settings {
  theme: Theme
}

export interface Theme {
  radius: number
}

export interface AvailabilityThresholds {
  thresholdUp: number
  thresholdDegraded: number
}

export interface StatusCounts {
  operational: number
  degraded: number
  down: number
  maintenance: number
  unknown: number
}

export interface UpcomingMaintenance {
  uid: string
  title: string
  description: string
  startsAt: string
  endsAt: string
  active: boolean
  affectedResources: string[]
}
