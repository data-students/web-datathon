<script lang="ts">
    import { pb } from '$lib/utils/pocketbase';
    import { goto } from '$app/navigation';
    import { isAdmin } from '$lib/stores/auth';

    if ($isAdmin) goto('/admin/dashboard');

    let email = $state('');
    let otp = $state('');
    let otpId = $state('');
    let step = $state<'email' | 'otp'>('email');
    let loading = $state(false);
    let error = $state('');

    async function requestOTP() {
        loading = true;
        error = '';
        try {
            const result = await pb.collection('admins').requestOTP(email);
            otpId = result.otpId;
            step = 'otp';
        } catch {
            error = 'Could not send OTP. Check the email address.';
        } finally {
            loading = false;
        }
    }

    async function verifyOTP() {
        loading = true;
        error = '';
        try {
            await pb.collection('admins').authWithOTP(otpId, otp);
            goto('/admin/dashboard');
        } catch {
            error = 'Invalid or expired OTP.';
        } finally {
            loading = false;
        }
    }
</script>

{#if step === 'email'}
    <input type="email" bind:value={email} placeholder="Admin email" />
    <button onclick={requestOTP} disabled={loading}>
        {loading ? 'Sending...' : 'Send OTP'}
    </button>
{:else}
    <p>Enter the code sent to {email}</p>
    <input type="text" bind:value={otp} placeholder="One-time code" />
    <button onclick={verifyOTP} disabled={loading}>
        {loading ? 'Verifying...' : 'Login'}
    </button>
    <button onclick={() => step = 'email'}>Back</button>
{/if}

{#if error}
    <p style="color: red">{error}</p>
{/if}