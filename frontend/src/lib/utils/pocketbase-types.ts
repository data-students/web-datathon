/**
* This file was @generated using pocketbase-typegen
*/

import type PocketBase from 'pocketbase'
import type { RecordService } from 'pocketbase'

export enum Collections {
	Authorigins = "_authOrigins",
	Externalauths = "_externalAuths",
	Mfas = "_mfas",
	Otps = "_otps",
	Superusers = "_superusers",
	Admins = "admins",
	Attendance = "attendance",
	Challenges = "challenges",
	MissionNotifications = "mission_notifications",
	MissionScans = "mission_scans",
	MissionSettings = "mission_settings",
	MissionSubscriptions = "mission_subscriptions",
	Profiles = "profiles",
	ReviewVotes = "review_votes",
	TeamInvites = "team_invites",
	Teams = "teams",
	Users = "users",
}

// Alias types for improved usability
export type IsoDateString = string
export type IsoAutoDateString = string & { readonly autodate: unique symbol }
export type RecordIdString = string
export type FileNameString = string & { readonly filename: unique symbol }
export type HTMLString = string

type ExpandType<T> = unknown extends T
	? T extends unknown
		? { expand?: unknown }
		: { expand: T }
	: { expand: T }

// System fields
export type BaseSystemFields<T = unknown> = {
	id: RecordIdString
	collectionId: string
	collectionName: Collections
} & ExpandType<T>

export type AuthSystemFields<T = unknown> = {
	email: string
	emailVisibility: boolean
	username: string
	verified: boolean
} & BaseSystemFields<T>

// Record types for each collection

export type AuthoriginsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	fingerprint: string
	id: string
	recordRef: string
	updated: IsoAutoDateString
}

export type ExternalauthsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	provider: string
	providerId: string
	recordRef: string
	updated: IsoAutoDateString
}

export type MfasRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	method: string
	recordRef: string
	updated: IsoAutoDateString
}

export type OtpsRecord = {
	collectionRef: string
	created: IsoAutoDateString
	id: string
	password: string
	recordRef: string
	sentTo?: string
	updated: IsoAutoDateString
}

export type SuperusersRecord = {
	created: IsoAutoDateString
	email: string
	emailVisibility?: boolean
	id: string
	password: string
	tokenKey: string
	updated: IsoAutoDateString
	verified?: boolean
}

export type AdminsRecord = {
	created: IsoAutoDateString
	email: string
	emailVisibility?: boolean
	id: string
	password: string
	tokenKey: string
	updated: IsoAutoDateString
	verified?: boolean
}

export type AttendanceRecord = {
	created: IsoAutoDateString
	id: string
	recorder: RecordIdString
	uid: RecordIdString
}

export type ChallengesRecord = {
	created: IsoAutoDateString
	description?: string
	id: string
	link?: string
	name?: string
	updated: IsoAutoDateString
}

// Written by hand to match pb_migrations/1790000700_data_missions.js, in the
// generator's own format, because `typegen` reads pb_data. A later run of the
// generator against a migrated database replaces these with the same thing.
export enum MissionNotificationsChannelOptions {
	"email" = "email",
	"discord" = "discord",
}
export type MissionNotificationsRecord = {
	channel: MissionNotificationsChannelOptions
	created: IsoAutoDateString
	id: string
	mission: string
	uid?: RecordIdString
}

export type MissionScansRecord = {
	claimed_at?: IsoDateString
	created: IsoAutoDateString
	id: string
	mission: string
	recorder: RecordIdString
	uid: RecordIdString
	updated: IsoAutoDateString
}

export enum MissionSettingsActiveOverrideOptions {
	"auto" = "auto",
	"active" = "active",
	"inactive" = "inactive",
}
export type MissionSettingsRecord = {
	active_override?: MissionSettingsActiveOverrideOptions
	created: IsoAutoDateString
	id: string
	mission: string
	scheduled_at?: IsoDateString
	updated: IsoAutoDateString
}

export type MissionSubscriptionsRecord = {
	created: IsoAutoDateString
	id: string
	uid: RecordIdString
}

export enum ProfilesUniversityOptions {
	"UPC" = "UPC",
	"UB" = "UB",
	"UPF" = "UPF",
	"UAB" = "UAB",
	"URL" = "URL",
	"UOC" = "UOC",
	"UDG" = "UDG",
	"URV" = "URV",
	"UDL" = "UDL",
	"OTHER" = "OTHER",
}

export enum ProfilesDegreeOptions {
	"BACHELOR’S" = "BACHELOR’S",
	"MASTER’S" = "MASTER’S",
	"PHD" = "PHD",
}

export enum ProfilesDietOptions {
	"VEGETARIAN" = "VEGETARIAN",
	"VEGAN" = "VEGAN",
	"GLUTEN-FREE" = "GLUTEN-FREE",
	"DAIRY-FREE" = "DAIRY-FREE",
	"LACTOSE-FREE" = "LACTOSE-FREE",
	"NUT-FREE" = "NUT-FREE",
	"SEAFOOD-FREE" = "SEAFOOD-FREE",
}

export enum ProfilesGenderOptions {
	"WOMAN" = "WOMAN",
	"MAN" = "MAN",
	"NON_BINARY" = "NON_BINARY",
	"PREFER_NOT_TO_SAY" = "PREFER_NOT_TO_SAY",
}

export enum ProfilesStudyLevelOptions {
	"BATXILLERAT" = "BATXILLERAT",
	"FP_CFGS" = "FP_CFGS",
	"GRAU" = "GRAU",
	"MASTER" = "MASTER",
	"PHD" = "PHD",
	"RECENT_GRADUATE" = "RECENT_GRADUATE",
}

export enum ProfilesDegreeFieldOptions {
	"DATA_AI" = "DATA_AI",
	"SOFTWARE" = "SOFTWARE",
	"MATHS_STATS" = "MATHS_STATS",
	"ENGINEERING" = "ENGINEERING",
	"BUSINESS" = "BUSINESS",
	"OTHER" = "OTHER",
}

export enum ProfilesStudyYearOptions {
	"E1" = "1",
	"E2" = "2",
	"E3" = "3",
	"E4" = "4",
	"E5" = "5",
	"E6" = "6",
}

export enum ProfilesFirstHackathonOptions {
	"YES" = "YES",
	"NO" = "NO",
}

export enum ProfilesShirtSizeOptions {
	"XS" = "XS",
	"S" = "S",
	"M" = "M",
	"L" = "L",
	"XL" = "XL",
	"XXL" = "XXL",
}

export enum ProfilesHeardAboutOptions {
	"PREVIOUS_EDITION" = "PREVIOUS_EDITION",
	"SOCIAL_MEDIA" = "SOCIAL_MEDIA",
	"UNIVERSITY" = "UNIVERSITY",
	"FRIENDS" = "FRIENDS",
	"POSTERS" = "POSTERS",
	"OTHER" = "OTHER",
}

export enum ProfilesParticipationOptions {
	"TEAM" = "TEAM",
	"SOLO" = "SOLO",
}
export type ProfilesRecord = {
	accessibility_notes?: string
	birthdate?: IsoDateString
	city?: string
	comments?: string
	consent_catering?: boolean
	consent_cv_sponsors?: boolean
	consent_image?: boolean
	country?: string
	cv?: FileNameString
	degree?: ProfilesDegreeOptions
	degree_field?: ProfilesDegreeFieldOptions
	degree_raw?: string
	diet?: ProfilesDietOptions[]
	dietary_notes?: string
	email_academic?: string
	first_hackathon?: ProfilesFirstHackathonOptions
	gender?: ProfilesGenderOptions
	github?: string
	heard_about?: ProfilesHeardAboutOptions
	heard_about_other?: string
	id: string
	linkedIn?: string
	motivation?: string
	name?: string
	participation?: ProfilesParticipationOptions
	participation_name?: string
	photo?: FileNameString
	privacy_accepted_at?: IsoDateString
	privacy_version?: string
	projects?: string
	shirt_size?: ProfilesShirtSizeOptions
	skill_level?: string
	study_level?: ProfilesStudyLevelOptions
	study_year?: ProfilesStudyYearOptions
	uid: RecordIdString
	university?: ProfilesUniversityOptions
	university_other?: string
	updated: IsoAutoDateString
}

export enum ReviewVotesVoteOptions {
	"FOR" = "FOR",
	"AGAINST" = "AGAINST",
}
export type ReviewVotesRecord = {
	applicant: RecordIdString
	created: IsoAutoDateString
	id: string
	note?: string
	reviewer: RecordIdString
	updated: IsoAutoDateString
	vote: ReviewVotesVoteOptions
}

export type TeamInvitesRecord = {
	created: IsoAutoDateString
	email: string
	id: string
	team: RecordIdString
}

export type TeamsRecord = {
	challenge?: RecordIdString
	code: string
	created: IsoAutoDateString
	id: string
	leader?: RecordIdString
	name?: string
	team_members?: RecordIdString[]
	updated: IsoAutoDateString
}

export enum UsersStatusOptions {
	"DRAFT" = "DRAFT",
	"WAITLIST" = "WAITLIST",
	"PENDING" = "PENDING",
	"ACCEPTED" = "ACCEPTED",
	"DECLINED" = "DECLINED",
	"VERIFIED" = "VERIFIED",
	"REJECTED" = "REJECTED",
	"WITHDRAWN" = "WITHDRAWN",
}
export type UsersRecord = {
	created: IsoAutoDateString
	draft_nudged_at?: IsoDateString
	email: string
	emailVisibility?: boolean
	id: string
	password: string
	reminded_at?: IsoDateString
	status?: UsersStatusOptions
	submitted_at?: IsoDateString
	tokenKey: string
	updated: IsoAutoDateString
	verified?: boolean
	withdrawn_at?: IsoDateString
	withdrawn_by?: string
	withdrawn_from?: string
}

// Response types include system fields and match responses from the PocketBase API
export type AuthoriginsResponse<Texpand = unknown> = Required<AuthoriginsRecord> & BaseSystemFields<Texpand>
export type ExternalauthsResponse<Texpand = unknown> = Required<ExternalauthsRecord> & BaseSystemFields<Texpand>
export type MfasResponse<Texpand = unknown> = Required<MfasRecord> & BaseSystemFields<Texpand>
export type OtpsResponse<Texpand = unknown> = Required<OtpsRecord> & BaseSystemFields<Texpand>
export type SuperusersResponse<Texpand = unknown> = Required<SuperusersRecord> & AuthSystemFields<Texpand>
export type AdminsResponse<Texpand = unknown> = Required<AdminsRecord> & AuthSystemFields<Texpand>
export type AttendanceResponse<Texpand = unknown> = Required<AttendanceRecord> & BaseSystemFields<Texpand>
export type ChallengesResponse<Texpand = unknown> = Required<ChallengesRecord> & BaseSystemFields<Texpand>
export type MissionNotificationsResponse<Texpand = unknown> = Required<MissionNotificationsRecord> & BaseSystemFields<Texpand>
export type MissionScansResponse<Texpand = unknown> = Required<MissionScansRecord> & BaseSystemFields<Texpand>
export type MissionSettingsResponse<Texpand = unknown> = Required<MissionSettingsRecord> & BaseSystemFields<Texpand>
export type MissionSubscriptionsResponse<Texpand = unknown> = Required<MissionSubscriptionsRecord> & BaseSystemFields<Texpand>
export type ProfilesResponse<Texpand = unknown> = Required<ProfilesRecord> & BaseSystemFields<Texpand>
export type ReviewVotesResponse<Texpand = unknown> = Required<ReviewVotesRecord> & BaseSystemFields<Texpand>
export type TeamInvitesResponse<Texpand = unknown> = Required<TeamInvitesRecord> & BaseSystemFields<Texpand>
export type TeamsResponse<Texpand = unknown> = Required<TeamsRecord> & BaseSystemFields<Texpand>
export type UsersResponse<Texpand = unknown> = Required<UsersRecord> & AuthSystemFields<Texpand>

// Types containing all Records and Responses, useful for creating typing helper functions

export type CollectionRecords = {
	_authOrigins: AuthoriginsRecord
	_externalAuths: ExternalauthsRecord
	_mfas: MfasRecord
	_otps: OtpsRecord
	_superusers: SuperusersRecord
	admins: AdminsRecord
	attendance: AttendanceRecord
	challenges: ChallengesRecord
	mission_notifications: MissionNotificationsRecord
	mission_scans: MissionScansRecord
	mission_settings: MissionSettingsRecord
	mission_subscriptions: MissionSubscriptionsRecord
	profiles: ProfilesRecord
	review_votes: ReviewVotesRecord
	team_invites: TeamInvitesRecord
	teams: TeamsRecord
	users: UsersRecord
}

export type CollectionResponses = {
	_authOrigins: AuthoriginsResponse
	_externalAuths: ExternalauthsResponse
	_mfas: MfasResponse
	_otps: OtpsResponse
	_superusers: SuperusersResponse
	admins: AdminsResponse
	attendance: AttendanceResponse
	challenges: ChallengesResponse
	mission_notifications: MissionNotificationsResponse
	mission_scans: MissionScansResponse
	mission_settings: MissionSettingsResponse
	mission_subscriptions: MissionSubscriptionsResponse
	profiles: ProfilesResponse
	review_votes: ReviewVotesResponse
	team_invites: TeamInvitesResponse
	teams: TeamsResponse
	users: UsersResponse
}

// Utility types for create/update operations

type ProcessCreateAndUpdateFields<T> = Omit<{
	// Omit AutoDate fields
	[K in keyof T as Extract<T[K], IsoAutoDateString> extends never ? K : never]: 
		// Convert FileNameString to File
		T[K] extends infer U ? 
			U extends (FileNameString | FileNameString[]) ? 
				U extends any[] ? File[] : File 
			: U
		: never
}, 'id'>

// Create type for Auth collections
export type CreateAuth<T> = {
	id?: RecordIdString
	email: string
	emailVisibility?: boolean
	password: string
	passwordConfirm: string
	verified?: boolean
} & ProcessCreateAndUpdateFields<T>

// Create type for Base collections
export type CreateBase<T> = {
	id?: RecordIdString
} & ProcessCreateAndUpdateFields<T>

// Update type for Auth collections
export type UpdateAuth<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof AuthSystemFields>
> & {
	email?: string
	emailVisibility?: boolean
	oldPassword?: string
	password?: string
	passwordConfirm?: string
	verified?: boolean
}

// Update type for Base collections
export type UpdateBase<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof BaseSystemFields>
>

// Get the correct create type for any collection
export type Create<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? CreateAuth<CollectionRecords[T]>
		: CreateBase<CollectionRecords[T]>

// Get the correct update type for any collection
export type Update<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? UpdateAuth<CollectionRecords[T]>
		: UpdateBase<CollectionRecords[T]>

// Type for usage with type asserted PocketBase instance
// https://github.com/pocketbase/js-sdk#specify-typescript-definitions

export type TypedPocketBase = {
	collection<T extends keyof CollectionResponses>(
		idOrName: T
	): RecordService<CollectionResponses[T]>
} & PocketBase
