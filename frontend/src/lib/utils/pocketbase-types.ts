/**
 * This file was @generated using pocketbase-typegen
 */

import type PocketBase from 'pocketbase';
import type { RecordService } from 'pocketbase';

export enum Collections {
	Authorigins = '_authOrigins',
	Externalauths = '_externalAuths',
	Mfas = '_mfas',
	Otps = '_otps',
	Superusers = '_superusers',
	Admins = 'admins',
	Attendance = 'attendance',
	Challenges = 'challenges',
	MealScans = 'meal_scans',
	MissionNotifications = 'mission_notifications',
	MissionScans = 'mission_scans',
	MissionSettings = 'mission_settings',
	PitchExtraSlots = 'pitch_extra_slots',
	PitchJuries = 'pitch_juries',
	PitchPresenters = 'pitch_presenters',
	PitchRegistrations = 'pitch_registrations',
	PitchSlots = 'pitch_slots',
	Profiles = 'profiles',
	ReviewVotes = 'review_votes',
	TeamInvites = 'team_invites',
	Teams = 'teams',
	TicketAudit = 'ticket_audit',
	TicketNotifications = 'ticket_notifications',
	TicketSettings = 'ticket_settings',
	Users = 'users',
	Volunteers = 'volunteers',
	VrScores = 'vr_scores',
	VrSlots = 'vr_slots',
	VrTickets = 'vr_tickets'
}

// Alias types for improved usability
export type IsoDateString = string;
export type IsoAutoDateString = string & { readonly autodate: unique symbol };
export type RecordIdString = string;
export type FileNameString = string & { readonly filename: unique symbol };
export type HTMLString = string;

type ExpandType<T> = unknown extends T
	? T extends unknown
		? { expand?: unknown }
		: { expand: T }
	: { expand: T };

// System fields
export type BaseSystemFields<T = unknown> = {
	id: RecordIdString;
	collectionId: string;
	collectionName: Collections;
} & ExpandType<T>;

export type AuthSystemFields<T = unknown> = {
	email: string;
	emailVisibility: boolean;
	username: string;
	verified: boolean;
} & BaseSystemFields<T>;

// Record types for each collection

export type AuthoriginsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	fingerprint: string;
	id: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type ExternalauthsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	provider: string;
	providerId: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type MfasRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	method: string;
	recordRef: string;
	updated: IsoAutoDateString;
};

export type OtpsRecord = {
	collectionRef: string;
	created: IsoAutoDateString;
	id: string;
	password: string;
	recordRef: string;
	sentTo?: string;
	updated: IsoAutoDateString;
};

export type SuperusersRecord = {
	created: IsoAutoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	password: string;
	tokenKey: string;
	updated: IsoAutoDateString;
	verified?: boolean;
};

export type AdminsRecord = {
	created: IsoAutoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	password: string;
	tokenKey: string;
	updated: IsoAutoDateString;
	verified?: boolean;
};

export type AttendanceRecord = {
	created: IsoAutoDateString;
	id: string;
	recorder: string;
	uid: RecordIdString;
};

export type ChallengesRecord = {
	created: IsoAutoDateString;
	description?: string;
	id: string;
	link?: string;
	name?: string;
	updated: IsoAutoDateString;
};

export type MealScansRecord = {
	created: IsoAutoDateString;
	id: string;
	meal: string;
	recorder: string;
	uid: RecordIdString;
	updated: IsoAutoDateString;
};

export type MissionNotificationsRecord = {
	created: IsoAutoDateString;
	id: string;
	mission: string;
};

export type MissionScansRecord = {
	claimed_at?: IsoDateString;
	created: IsoAutoDateString;
	id: string;
	mission: string;
	recorder: string;
	uid: RecordIdString;
	updated: IsoAutoDateString;
};

export enum MissionSettingsActiveOverrideOptions {
	'auto' = 'auto',
	'active' = 'active',
	'inactive' = 'inactive'
}
export type MissionSettingsRecord = {
	active_override?: MissionSettingsActiveOverrideOptions;
	created: IsoAutoDateString;
	id: string;
	mission: string;
	scheduled_at?: IsoDateString;
	updated: IsoAutoDateString;
};

export enum PitchExtraSlotsKindOptions {
	'side' = 'side',
	'promoted' = 'promoted'
}

export enum PitchExtraSlotsStatusOptions {
	'pending' = 'pending',
	'done' = 'done',
	'skipped' = 'skipped'
}

export enum PitchExtraSlotsManualOptions {
	'auto' = 'auto',
	'on' = 'on',
	'off' = 'off'
}
export type PitchExtraSlotsRecord = {
	created: IsoAutoDateString;
	done_by?: RecordIdString;
	id: string;
	jury: number;
	kind: PitchExtraSlotsKindOptions;
	manual?: PitchExtraSlotsManualOptions;
	position: number;
	reason?: string;
	scheduled_at: IsoDateString;
	started_at?: IsoDateString;
	status: PitchExtraSlotsStatusOptions;
	team: RecordIdString;
	updated: IsoAutoDateString;
};

export type PitchJuriesRecord = {
	challenges?: RecordIdString[];
	created: IsoAutoDateString;
	id: string;
	label?: string;
	number: number;
	room?: string;
	updated: IsoAutoDateString;
};

export type PitchPresentersRecord = {
	chosen_by?: RecordIdString;
	created: IsoAutoDateString;
	id: string;
	presenter: RecordIdString;
	team: RecordIdString;
	updated: IsoAutoDateString;
};

export type PitchRegistrationsRecord = {
	challenge: RecordIdString;
	created: IsoAutoDateString;
	evaluation_team_name?: string;
	id: string;
	registered_by: RecordIdString;
	repo_url?: string;
	side_challenge?: string;
	sponsor_jury?: boolean;
	team: RecordIdString;
	updated: IsoAutoDateString;
	updated_by?: RecordIdString;
};

export enum PitchSlotsStatusOptions {
	'pending' = 'pending',
	'done' = 'done',
	'skipped' = 'skipped'
}

export enum PitchSlotsManualOptions {
	'auto' = 'auto',
	'on' = 'on',
	'off' = 'off'
}
export type PitchSlotsRecord = {
	created: IsoAutoDateString;
	done_by?: RecordIdString;
	id: string;
	jury: number;
	manual?: PitchSlotsManualOptions;
	position: number;
	presenter?: RecordIdString;
	scheduled_at: IsoDateString;
	started_at?: IsoDateString;
	status: PitchSlotsStatusOptions;
	team: RecordIdString;
	updated: IsoAutoDateString;
};

export enum ProfilesUniversityOptions {
	'UPC' = 'UPC',
	'UB' = 'UB',
	'UPF' = 'UPF',
	'UAB' = 'UAB',
	'URL' = 'URL',
	'UOC' = 'UOC',
	'UDG' = 'UDG',
	'URV' = 'URV',
	'UDL' = 'UDL',
	'OTHER' = 'OTHER'
}

export enum ProfilesDegreeOptions {
	'BACHELOR’S' = 'BACHELOR’S',
	'MASTER’S' = 'MASTER’S',
	'PHD' = 'PHD'
}

export enum ProfilesDietOptions {
	'VEGETARIAN' = 'VEGETARIAN',
	'VEGAN' = 'VEGAN',
	'GLUTEN-FREE' = 'GLUTEN-FREE',
	'DAIRY-FREE' = 'DAIRY-FREE',
	'LACTOSE-FREE' = 'LACTOSE-FREE',
	'NUT-FREE' = 'NUT-FREE',
	'SEAFOOD-FREE' = 'SEAFOOD-FREE'
}

export enum ProfilesGenderOptions {
	'WOMAN' = 'WOMAN',
	'MAN' = 'MAN',
	'NON_BINARY' = 'NON_BINARY',
	'PREFER_NOT_TO_SAY' = 'PREFER_NOT_TO_SAY'
}

export enum ProfilesStudyLevelOptions {
	'BATXILLERAT' = 'BATXILLERAT',
	'FP_CFGS' = 'FP_CFGS',
	'GRAU' = 'GRAU',
	'MASTER' = 'MASTER',
	'PHD' = 'PHD',
	'RECENT_GRADUATE' = 'RECENT_GRADUATE'
}

export enum ProfilesDegreeFieldOptions {
	'DATA_AI' = 'DATA_AI',
	'SOFTWARE' = 'SOFTWARE',
	'MATHS_STATS' = 'MATHS_STATS',
	'ENGINEERING' = 'ENGINEERING',
	'BUSINESS' = 'BUSINESS',
	'OTHER' = 'OTHER'
}

export enum ProfilesStudyYearOptions {
	'E1' = '1',
	'E2' = '2',
	'E3' = '3',
	'E4' = '4',
	'E5' = '5',
	'E6' = '6'
}

export enum ProfilesFirstHackathonOptions {
	'YES' = 'YES',
	'NO' = 'NO'
}

export enum ProfilesShirtSizeOptions {
	'XS' = 'XS',
	'S' = 'S',
	'M' = 'M',
	'L' = 'L',
	'XL' = 'XL',
	'XXL' = 'XXL'
}

export enum ProfilesHeardAboutOptions {
	'PREVIOUS_EDITION' = 'PREVIOUS_EDITION',
	'SOCIAL_MEDIA' = 'SOCIAL_MEDIA',
	'UNIVERSITY' = 'UNIVERSITY',
	'FRIENDS' = 'FRIENDS',
	'POSTERS' = 'POSTERS',
	'OTHER' = 'OTHER'
}

export enum ProfilesParticipationOptions {
	'TEAM' = 'TEAM',
	'SOLO' = 'SOLO'
}
export type ProfilesRecord = {
	accessibility_notes?: string;
	birthdate?: IsoDateString;
	city?: string;
	comments?: string;
	consent_catering?: boolean;
	consent_cv_sponsors?: boolean;
	consent_image?: boolean;
	country?: string;
	cv?: FileNameString;
	degree?: ProfilesDegreeOptions;
	degree_field?: ProfilesDegreeFieldOptions;
	degree_raw?: string;
	diet?: ProfilesDietOptions[];
	dietary_notes?: string;
	email_academic?: string;
	first_hackathon?: ProfilesFirstHackathonOptions;
	gender?: ProfilesGenderOptions;
	github?: string;
	heard_about?: ProfilesHeardAboutOptions;
	heard_about_other?: string;
	id: string;
	linkedIn?: string;
	motivation?: string;
	name?: string;
	participation?: ProfilesParticipationOptions;
	participation_name?: string;
	photo?: FileNameString;
	privacy_accepted_at?: IsoDateString;
	privacy_version?: string;
	projects?: string;
	shirt_size?: ProfilesShirtSizeOptions;
	skill_level?: string;
	study_level?: ProfilesStudyLevelOptions;
	study_year?: ProfilesStudyYearOptions;
	uid: RecordIdString;
	university?: ProfilesUniversityOptions;
	university_other?: string;
	updated: IsoAutoDateString;
};

export enum ReviewVotesVoteOptions {
	'FOR' = 'FOR',
	'AGAINST' = 'AGAINST'
}
export type ReviewVotesRecord = {
	applicant: RecordIdString;
	created: IsoAutoDateString;
	id: string;
	note?: string;
	reviewer: RecordIdString;
	updated: IsoAutoDateString;
	vote: ReviewVotesVoteOptions;
};

export type TeamInvitesRecord = {
	created: IsoAutoDateString;
	email: string;
	id: string;
	team: RecordIdString;
};

export type TeamsRecord = {
	challenge?: RecordIdString;
	code: string;
	created: IsoAutoDateString;
	id: string;
	leader?: RecordIdString;
	name?: string;
	team_members?: RecordIdString[];
	updated: IsoAutoDateString;
};

export enum TicketAuditTargetTypeOptions {
	'vr_ticket' = 'vr_ticket',
	'vr_slot' = 'vr_slot',
	'vr_score' = 'vr_score',
	'pitch_slot' = 'pitch_slot',
	'pitch_presenter' = 'pitch_presenter',
	'pitch_jury' = 'pitch_jury'
}
export type TicketAuditRecord<Tafter = unknown, Tbefore = unknown> = {
	action: string;
	actor?: RecordIdString;
	actor_user?: RecordIdString;
	after?: null | Tafter;
	before?: null | Tbefore;
	created: IsoAutoDateString;
	id: string;
	reason: string;
	target_id?: string;
	target_label?: string;
	target_type: TicketAuditTargetTypeOptions;
};

export enum TicketNotificationsKindOptions {
	'published' = 'published',
	'ahead1' = 'ahead1',
	'vr_shift' = 'vr_shift'
}

export enum TicketNotificationsChannelOptions {
	'email' = 'email'
}

export enum TicketNotificationsStatusOptions {
	'pending' = 'pending',
	'sent' = 'sent',
	'failed' = 'failed'
}
export type TicketNotificationsRecord = {
	attempts?: number;
	channel: TicketNotificationsChannelOptions;
	created: IsoAutoDateString;
	id: string;
	kind: TicketNotificationsKindOptions;
	ref?: string;
	status: TicketNotificationsStatusOptions;
	updated: IsoAutoDateString;
	who: string;
};

export type TicketSettingsRecord<Tvalue = unknown> = {
	created: IsoAutoDateString;
	id: string;
	key: string;
	updated: IsoAutoDateString;
	value?: null | Tvalue;
};

export enum UsersStatusOptions {
	'DRAFT' = 'DRAFT',
	'WAITLIST' = 'WAITLIST',
	'PENDING' = 'PENDING',
	'ACCEPTED' = 'ACCEPTED',
	'DECLINED' = 'DECLINED',
	'VERIFIED' = 'VERIFIED',
	'REJECTED' = 'REJECTED',
	'WITHDRAWN' = 'WITHDRAWN'
}
export type UsersRecord = {
	created: IsoAutoDateString;
	draft_nudged_at?: IsoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	password: string;
	reminded_at?: IsoDateString;
	status?: UsersStatusOptions;
	submitted_at?: IsoDateString;
	tokenKey: string;
	updated: IsoAutoDateString;
	verified?: boolean;
	withdrawn_at?: IsoDateString;
	withdrawn_by?: string;
	withdrawn_from?: string;
};

export type VolunteersRecord = {
	created: IsoAutoDateString;
	email: string;
	emailVisibility?: boolean;
	id: string;
	password: string;
	tokenKey: string;
	updated: IsoAutoDateString;
	verified?: boolean;
};

export enum VrScoresGameOptions {
	'round' = 'round',
	'tiebreak' = 'tiebreak',
	'final' = 'final'
}
export type VrScoresRecord = {
	attempt: number;
	created: IsoAutoDateString;
	entered_by: string;
	game: VrScoresGameOptions;
	id: string;
	kills?: number;
	reason?: string;
	slot: string;
	supersedes?: string;
	uid: RecordIdString;
};

export enum VrSlotsManualOptions {
	'auto' = 'auto',
	'on' = 'on',
	'off' = 'off'
}
export type VrSlotsRecord = {
	capacity: number;
	created: IsoAutoDateString;
	ends_at: IsoDateString;
	id: string;
	manual?: VrSlotsManualOptions;
	starts_at: IsoDateString;
	updated: IsoAutoDateString;
};

export enum VrTicketsStatusOptions {
	'booked' = 'booked',
	'checked_in' = 'checked_in',
	'cancelled' = 'cancelled',
	'no_show' = 'no_show'
}

export enum VrTicketsManualOptions {
	'auto' = 'auto',
	'on' = 'on',
	'off' = 'off'
}
export type VrTicketsRecord = {
	checked_in_at?: IsoDateString;
	checked_in_by?: RecordIdString;
	created: IsoAutoDateString;
	id: string;
	manual?: VrTicketsManualOptions;
	seat: number;
	slot: RecordIdString;
	status: VrTicketsStatusOptions;
	uid: RecordIdString;
	updated: IsoAutoDateString;
};

// Response types include system fields and match responses from the PocketBase API
export type AuthoriginsResponse<Texpand = unknown> = Required<AuthoriginsRecord> &
	BaseSystemFields<Texpand>;
export type ExternalauthsResponse<Texpand = unknown> = Required<ExternalauthsRecord> &
	BaseSystemFields<Texpand>;
export type MfasResponse<Texpand = unknown> = Required<MfasRecord> & BaseSystemFields<Texpand>;
export type OtpsResponse<Texpand = unknown> = Required<OtpsRecord> & BaseSystemFields<Texpand>;
export type SuperusersResponse<Texpand = unknown> = Required<SuperusersRecord> &
	AuthSystemFields<Texpand>;
export type AdminsResponse<Texpand = unknown> = Required<AdminsRecord> & AuthSystemFields<Texpand>;
export type AttendanceResponse<Texpand = unknown> = Required<AttendanceRecord> &
	BaseSystemFields<Texpand>;
export type ChallengesResponse<Texpand = unknown> = Required<ChallengesRecord> &
	BaseSystemFields<Texpand>;
export type MealScansResponse<Texpand = unknown> = Required<MealScansRecord> &
	BaseSystemFields<Texpand>;
export type MissionNotificationsResponse<Texpand = unknown> = Required<MissionNotificationsRecord> &
	BaseSystemFields<Texpand>;
export type MissionScansResponse<Texpand = unknown> = Required<MissionScansRecord> &
	BaseSystemFields<Texpand>;
export type MissionSettingsResponse<Texpand = unknown> = Required<MissionSettingsRecord> &
	BaseSystemFields<Texpand>;
export type PitchExtraSlotsResponse<Texpand = unknown> = Required<PitchExtraSlotsRecord> &
	BaseSystemFields<Texpand>;
export type PitchJuriesResponse<Texpand = unknown> = Required<PitchJuriesRecord> &
	BaseSystemFields<Texpand>;
export type PitchPresentersResponse<Texpand = unknown> = Required<PitchPresentersRecord> &
	BaseSystemFields<Texpand>;
export type PitchRegistrationsResponse<Texpand = unknown> = Required<PitchRegistrationsRecord> &
	BaseSystemFields<Texpand>;
export type PitchSlotsResponse<Texpand = unknown> = Required<PitchSlotsRecord> &
	BaseSystemFields<Texpand>;
export type ProfilesResponse<Texpand = unknown> = Required<ProfilesRecord> &
	BaseSystemFields<Texpand>;
export type ReviewVotesResponse<Texpand = unknown> = Required<ReviewVotesRecord> &
	BaseSystemFields<Texpand>;
export type TeamInvitesResponse<Texpand = unknown> = Required<TeamInvitesRecord> &
	BaseSystemFields<Texpand>;
export type TeamsResponse<Texpand = unknown> = Required<TeamsRecord> & BaseSystemFields<Texpand>;
export type TicketAuditResponse<Tafter = unknown, Tbefore = unknown, Texpand = unknown> = Required<
	TicketAuditRecord<Tafter, Tbefore>
> &
	BaseSystemFields<Texpand>;
export type TicketNotificationsResponse<Texpand = unknown> = Required<TicketNotificationsRecord> &
	BaseSystemFields<Texpand>;
export type TicketSettingsResponse<Tvalue = unknown, Texpand = unknown> = Required<
	TicketSettingsRecord<Tvalue>
> &
	BaseSystemFields<Texpand>;
export type UsersResponse<Texpand = unknown> = Required<UsersRecord> & AuthSystemFields<Texpand>;
export type VolunteersResponse<Texpand = unknown> = Required<VolunteersRecord> &
	AuthSystemFields<Texpand>;
export type VrScoresResponse<Texpand = unknown> = Required<VrScoresRecord> &
	BaseSystemFields<Texpand>;
export type VrSlotsResponse<Texpand = unknown> = Required<VrSlotsRecord> &
	BaseSystemFields<Texpand>;
export type VrTicketsResponse<Texpand = unknown> = Required<VrTicketsRecord> &
	BaseSystemFields<Texpand>;

// Types containing all Records and Responses, useful for creating typing helper functions

export type CollectionRecords = {
	_authOrigins: AuthoriginsRecord;
	_externalAuths: ExternalauthsRecord;
	_mfas: MfasRecord;
	_otps: OtpsRecord;
	_superusers: SuperusersRecord;
	admins: AdminsRecord;
	attendance: AttendanceRecord;
	challenges: ChallengesRecord;
	meal_scans: MealScansRecord;
	mission_notifications: MissionNotificationsRecord;
	mission_scans: MissionScansRecord;
	mission_settings: MissionSettingsRecord;
	pitch_extra_slots: PitchExtraSlotsRecord;
	pitch_juries: PitchJuriesRecord;
	pitch_presenters: PitchPresentersRecord;
	pitch_registrations: PitchRegistrationsRecord;
	pitch_slots: PitchSlotsRecord;
	profiles: ProfilesRecord;
	review_votes: ReviewVotesRecord;
	team_invites: TeamInvitesRecord;
	teams: TeamsRecord;
	ticket_audit: TicketAuditRecord;
	ticket_notifications: TicketNotificationsRecord;
	ticket_settings: TicketSettingsRecord;
	users: UsersRecord;
	volunteers: VolunteersRecord;
	vr_scores: VrScoresRecord;
	vr_slots: VrSlotsRecord;
	vr_tickets: VrTicketsRecord;
};

export type CollectionResponses = {
	_authOrigins: AuthoriginsResponse;
	_externalAuths: ExternalauthsResponse;
	_mfas: MfasResponse;
	_otps: OtpsResponse;
	_superusers: SuperusersResponse;
	admins: AdminsResponse;
	attendance: AttendanceResponse;
	challenges: ChallengesResponse;
	meal_scans: MealScansResponse;
	mission_notifications: MissionNotificationsResponse;
	mission_scans: MissionScansResponse;
	mission_settings: MissionSettingsResponse;
	pitch_extra_slots: PitchExtraSlotsResponse;
	pitch_juries: PitchJuriesResponse;
	pitch_presenters: PitchPresentersResponse;
	pitch_registrations: PitchRegistrationsResponse;
	pitch_slots: PitchSlotsResponse;
	profiles: ProfilesResponse;
	review_votes: ReviewVotesResponse;
	team_invites: TeamInvitesResponse;
	teams: TeamsResponse;
	ticket_audit: TicketAuditResponse;
	ticket_notifications: TicketNotificationsResponse;
	ticket_settings: TicketSettingsResponse;
	users: UsersResponse;
	volunteers: VolunteersResponse;
	vr_scores: VrScoresResponse;
	vr_slots: VrSlotsResponse;
	vr_tickets: VrTicketsResponse;
};

// Utility types for create/update operations

type ProcessCreateAndUpdateFields<T> = Omit<
	{
		// Omit AutoDate fields
		[K in keyof T as Extract<T[K], IsoAutoDateString> extends never
			? K
			: never]: // Convert FileNameString to File
		T[K] extends infer U
			? U extends FileNameString | FileNameString[]
				? U extends any[]
					? File[]
					: File
				: U
			: never;
	},
	'id'
>;

// Create type for Auth collections
export type CreateAuth<T> = {
	id?: RecordIdString;
	email: string;
	emailVisibility?: boolean;
	password: string;
	passwordConfirm: string;
	verified?: boolean;
} & ProcessCreateAndUpdateFields<T>;

// Create type for Base collections
export type CreateBase<T> = {
	id?: RecordIdString;
} & ProcessCreateAndUpdateFields<T>;

// Update type for Auth collections
export type UpdateAuth<T> = Partial<
	Omit<ProcessCreateAndUpdateFields<T>, keyof AuthSystemFields>
> & {
	email?: string;
	emailVisibility?: boolean;
	oldPassword?: string;
	password?: string;
	passwordConfirm?: string;
	verified?: boolean;
};

// Update type for Base collections
export type UpdateBase<T> = Partial<Omit<ProcessCreateAndUpdateFields<T>, keyof BaseSystemFields>>;

// Get the correct create type for any collection
export type Create<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? CreateAuth<CollectionRecords[T]>
		: CreateBase<CollectionRecords[T]>;

// Get the correct update type for any collection
export type Update<T extends keyof CollectionResponses> =
	CollectionResponses[T] extends AuthSystemFields
		? UpdateAuth<CollectionRecords[T]>
		: UpdateBase<CollectionRecords[T]>;

// Type for usage with type asserted PocketBase instance
// https://github.com/pocketbase/js-sdk#specify-typescript-definitions

export type TypedPocketBase = {
	collection<T extends keyof CollectionResponses>(
		idOrName: T
	): RecordService<CollectionResponses[T]>;
} & PocketBase;
