export type Role = "general" | "volunteer" | "admin"

export type User = {
  user_id: number
  name: string
  email: string
  phone: string
  role: Role
}

/** Error body returned by the Flask API: `{ error, fields? }`. */
export type ApiErrorBody = {
  error: string
  fields?: Record<string, string>
}

/** The review cycle shared by every kind of submission. `withdrawn` = the
 *  submitter's account was deleted before it was decided. */
export type ReviewStatus = "pending" | "approved" | "rejected" | "withdrawn"

/** Volunteer requests add a confirm / decline step after approval. */
export type VolunteerStatus =
  | ReviewStatus
  | "confirmed"
  | "declined"

/** ISO date "YYYY-MM-DD". */
export type IsoDate = string
/** Naive server-local timestamp "YYYY-MM-DDTHH:mm:ss". */
export type IsoDateTime = string

/* ----------------------------------------------------------- Reference */

export type ReliefType = "winter" | "flood" | "both"

export type AidUnit = "pieces" | "taka"

export type AidType = {
  aid_type_id: number
  name: string
  unit: AidUnit
}

export type Geo = {
  divisions: { name: string; districts: string[] }[]
}

/** F4: one need of a listed location. Only approved contributions count. */
export type LocationNeed = {
  aid_type_id: number
  name: string
  unit: AidUnit
  estimated: number
  received: number
  remaining: number
  is_met: boolean
}

/** F4: GET /api/locations and /api/locations/<id> */
export type Location = {
  location_id: number
  relief_type: ReliefType
  division: string
  district: string
  area: string
  description: string
  people_affected: number
  listed_on: IsoDateTime
  volunteer_count: number
  needs: LocationNeed[]
}

export type DistrictOption = { division: string; district: string }

/* -------------------------------------------------------------- Account */

/** GET /api/me (also issues due certificates). */
export type AccountOverview = {
  user: User
  new_certificates: number
}

export type RequestedNeed = {
  aid_type_id: number
  name: string
  unit: AidUnit
  estimated_amount: number
}

/** F5: GET /api/me/location-requests */
export type LocationRequest = {
  request_id: number
  submitted_by: number
  submitter_name: string
  relief_type: ReliefType
  division: string
  district: string
  area: string
  description: string
  people_affected: number
  submitted_on: IsoDateTime
  status: ReviewStatus
  reviewed_on: IsoDateTime | null
  remark: string | null
  location_id: number | null
  needs: RequestedNeed[]
}

type PlaceFields = {
  location_id: number | null
  area: string | null
  district: string | null
  division: string | null
}

/** F6: GET /api/me/pledges */
export type Pledge = PlaceFields & {
  pledge_id: number
  amount: number
  aid_type_id: number | null
  aid_type: string | null
  submitted_on: IsoDateTime
  status: ReviewStatus
  reviewed_on: IsoDateTime | null
  remark: string | null
}

/** F7: GET /api/me/donations */
export type Donation = PlaceFields & {
  donation_id: number
  quantity: number
  note: string | null
  aid_type_id: number
  aid_type: string
  submitted_on: IsoDateTime
  status: ReviewStatus
  reviewed_on: IsoDateTime | null
  remark: string | null
}

/** F8: GET /api/me/upgrade-requests */
export type UpgradeRequest = {
  upgrade_id: number
  submitted_on: IsoDateTime
  status: ReviewStatus
  reviewed_on: IsoDateTime | null
  remark: string | null
}

/** F9: GET /api/me/volunteer-requests */
export type VolunteerRequest = {
  join_id: number
  location_id: number
  division: string
  district: string
  area: string
  volunteer_date: IsoDate
  hours: number
  submitted_on: IsoDateTime
  status: VolunteerStatus
  reviewed_on: IsoDateTime | null
  remark: string | null
  confirmed_on: IsoDateTime | null
  date_passed: boolean
  certificate_id: number | null
}

/** F1: GET /api/me/certificates */
export type Certificate = {
  certificate_id: number
  join_id: number
  volunteer_date: IsoDate
  hours_helped: number
  issued_on: IsoDateTime
  volunteer_name: string
  location_id: number
  division: string
  district: string
  area: string
}

/* --------------------------------------------------------------- Review */

type ReviewItemBase = {
  id: number
  submitted_by: number
  submitter_name: string
  submitted_on: IsoDateTime
  is_own: boolean
}

type ReviewPlace = {
  location_id: number
  area: string
  district: string
  division: string
} | null

export type LocationRequestReviewItem = ReviewItemBase & {
  kind: "location_request"
  details: {
    relief_type: ReliefType
    division: string
    district: string
    area: string
    description: string
    people_affected: number
    already_listed: boolean
    needs: RequestedNeed[]
  }
}

export type PledgeReviewItem = ReviewItemBase & {
  kind: "pledge"
  details: { amount: number; aid_type: string | null; location: ReviewPlace }
}

export type DonationReviewItem = ReviewItemBase & {
  kind: "donation"
  details: {
    quantity: number
    note: string | null
    aid_type: string
    location: ReviewPlace
  }
}

export type UpgradeRequestReviewItem = ReviewItemBase & {
  kind: "upgrade_request"
  details: {
    email: string
    phone: string
    member_since: IsoDateTime
    current_role: Role
  }
}

export type VolunteerRequestReviewItem = ReviewItemBase & {
  kind: "volunteer_request"
  details: {
    location_id: number
    division: string
    district: string
    area: string
    volunteer_date: IsoDate
    hours: number
    date_passed: boolean
  }
}

export type ReviewItem =
  | LocationRequestReviewItem
  | PledgeReviewItem
  | DonationReviewItem
  | UpgradeRequestReviewItem
  | VolunteerRequestReviewItem

export type ReviewKind = ReviewItem["kind"]

/** F10: GET /api/review/queue */
export type ReviewQueue = {
  items: ReviewItem[]
  counts: Record<ReviewKind, number>
}

/* ----------------------------------------------------- Account management */

export type ManagedUser = {
  user_id: number
  name: string
  email: string
  phone: string
  role: Role
  account_status: "active" | "deleted"
  created_at: IsoDateTime
  is_self: boolean
}

/** F2: GET /api/admin/users */
export type UserList = {
  users: ManagedUser[]
  admin_count: number
}

/* -------------------------------------------------------------- Landing */

export type TopPledger = {
  user_id: number
  name: string
  total_pledged: number
}

export type RecentVolunteer = {
  user_id: number
  name: string
  last_volunteered: IsoDate
}

export type ReliefLeader = {
  user_id: number
  name: string
  reliefs: number
  total_hours: number
}

export type LandingTotals = {
  general_fund: number
  locations: number
  volunteers: number
  needs_met: number
  needs_total: number
}

/** F3: GET /api/stats/leaderboards */
export type Leaderboards = {
  top_pledgers: TopPledger[]
  recent_volunteers: RecentVolunteer[]
  most_reliefs: ReliefLeader[]
  totals: LandingTotals
}

/* --------------------------------------------------------------- Report */

/** F11: GET /api/reports/summary */
export type ReportAidRow = {
  relief_type: ReliefType
  district: string
  aid_type_id: number
  aid_type: string
  unit: AidUnit
  locations: number
  needed: number
  received: number
  remaining: number
}

export type StatusCounts = Record<
  "pending" | "approved" | "rejected" | "withdrawn",
  number
>

export type ReliefReport = {
  by_aid: ReportAidRow[]
  volunteers: { relief_type: ReliefType; district: string; volunteers: number }[]
  general_fund: number
  unallocated: { aid_type: string; unit: AidUnit; total: number }[]
  top_locations: {
    location_id: number
    relief_type: ReliefType
    division: string
    district: string
    area: string
    unmet_share: number
    open_needs: number
  }[]
  status_counts: Record<
    | "location_request"
    | "pledge"
    | "donation"
    | "upgrade_request"
    | "volunteer_request",
    StatusCounts
  >
}
