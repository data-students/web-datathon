import PocketBase from 'pocketbase';
import type { TypedPocketBase, UsersResponse } from './pocketbase-types';
import { goto } from '$app/navigation';

export const pb = new PocketBase('http://127.0.0.1:8090') as TypedPocketBase;
pb.autoCancellation(false);

// Helper to get current authenticated user with proper typing
export function getCurrentUser(): UsersResponse | null {
  if (!pb.authStore.isValid || !pb.authStore.record) {
    return null;
  }
  return pb.authStore.record as UsersResponse;
}

// Helper function to log out the user and redirect to a specified path
export function logout(redirect = '/') {
    pb.authStore.clear();
    goto(redirect, { replaceState: true });
}

export async function refreshAuth() {
    const collection = pb.authStore.record?.collectionName;
    if (!collection) throw new Error('No auth collection');
    await pb.collection(collection).authRefresh();
}