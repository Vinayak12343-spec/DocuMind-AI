const { createClient } = require("@supabase/supabase-js");

let adminClient;

function isServerKey(key) {
    if (key.startsWith("sb_secret_")) return true;

    try {
        const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
        return payload.role === "service_role";
    } catch {
        return false;
    }
}

function getSupabaseAdmin() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key || !isServerKey(key)) {
        throw new Error("A server-only Supabase key is required for private uploads.");
    }

    if (!adminClient) {
        adminClient = createClient(url, key, {
            auth: { autoRefreshToken: false, persistSession: false }
        });
    }

    return adminClient;
}

module.exports = { getSupabaseAdmin };

