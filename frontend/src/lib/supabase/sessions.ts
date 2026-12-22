"use client";

import { getSupabase, safeSupabaseCall } from "@/lib/supabaseClient";

export type Consent = "accept" | "decline";

export type UserSessionInsert = {
    session_id: string;
    username: string;
    consent: Consent;
    film_count: number | null;
    favorite_genre: string | null;
};

export async function upsertUserSession(input: UserSessionInsert) {
    if (!input.session_id || !input.username || (input.consent !== "accept" && input.consent !== "decline")) {
        throw new Error("invalid payload, check session_id, username, and consent.");
    }
    
    
    const supabase = getSupabase();
    const { error } = await safeSupabaseCall(() =>
        supabase.rpc("upsert_user_session", {
            p_session_id: input.session_id,
            p_username: input.username,
            p_consent: input.consent,
            p_film_count: input.film_count ?? null,
            p_favorite_genre: input.favorite_genre ?? null,
        })
    );

    if (error) {
        // Network errors (DNS / timeout) are handled and logged by safeSupabaseCall
        if ('code' in error && error.code === 'NETWORK_ERROR') {
            console.warn('[supabase] session upsert skipped (network error):', error.message);
            return;
        }
        throw error;
    }
    
}