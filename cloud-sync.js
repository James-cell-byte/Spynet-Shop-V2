// SPYNET SHOP V2 - CLOUD SYNCHRONIZATION

const SPYNET_SHOP_ID = "907ec473-14a7-43d9-a1d4-6f79039e361f";

window.SpynetCloud = {

    async testConnection() {

        const client = window.supabaseClient;

        if (!client) {
            throw new Error("Supabase client not found.");
        }

        const { data: { user }, error: authError } =
            await client.auth.getUser();

        if (authError || !user) {
            throw new Error("Please log in first.");
        }

        const { data, error } = await client
            .from("shops")
            .select("id, name")
            .eq("id", SPYNET_SHOP_ID)
            .single();

        if (error) {
            throw error;
        }

        return {
            user: user.id,
            shop: data
        };
    }

};
