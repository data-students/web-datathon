import { writable, derived } from 'svelte/store';
import { pb } from '$lib/utils/pocketbase';
import type {
	UsersResponse,
	AdminsResponse,
	VolunteersResponse
} from '$lib/utils/pocketbase-types';

type AuthUser = UsersResponse | AdminsResponse | VolunteersResponse | null;

export const user = writable<AuthUser>(pb.authStore.record as AuthUser);

pb.authStore.onChange(() => {
	user.set(pb.authStore.record as AuthUser);
});

export const isLoggedIn = derived(user, ($user) => !!$user);

export const isUser = derived(user, ($user) => $user?.collectionName === 'users');
export const isAdmin = derived(user, ($user) => $user?.collectionName === 'admins');
export const isVolunteer = derived(user, ($user) => $user?.collectionName === 'volunteers');
export const isStaff = derived(
	user,
	($user) => $user?.collectionName === 'admins' || $user?.collectionName === 'volunteers'
);

export const isVerified = derived(
	user,
	($user) => $user?.collectionName === 'users' && ($user as UsersResponse)?.status === 'VERIFIED'
);
