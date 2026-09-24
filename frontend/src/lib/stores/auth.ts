import { writable, derived } from 'svelte/store';
import { pb } from '$lib/utils/pocketbase';
import type { UsersResponse, AdminsResponse } from '$lib/utils/pocketbase-types';

type AuthUser = UsersResponse | AdminsResponse | null;

export const user = writable<AuthUser>(pb.authStore.record as AuthUser);

pb.authStore.onChange(() => {
	user.set(pb.authStore.record as AuthUser);
});

export const isLoggedIn = derived(user, ($user) => !!$user);

export const isUser = derived(user, ($user) => $user?.collectionName === 'users');
export const isAdmin = derived(user, ($user) => $user?.collectionName === 'admins');

/**
 * Sent the form, whatever came of it. Teams open here: a rejected participant
 * cannot found or join one any more, but can still see theirs and leave it.
 */
export const hasSubmitted = derived(user, ($user) => {
	if ($user?.collectionName !== 'users') return false;
	const status = ($user as UsersResponse).status;
	return !!status && status !== 'DRAFT';
});

export const isVerified = derived(
	user,
	($user) => $user?.collectionName === 'users' && ($user as UsersResponse)?.status === 'VERIFIED'
);
