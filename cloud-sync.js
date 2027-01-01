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
    },

    // SAFE FIRST UPLOAD - INSERT ONLY

    async uploadInitialData() {

        const client = window.supabaseClient;

        if (!client) {
            throw new Error("Supabase client not found.");
        }

        await this.testConnection();

        const snapshot = await window.SpynetDB.getAllDataSnapshot();

        const tables = {
            products: snapshot.products,
            sales: snapshot.sales,
            transactions: snapshot.transactions,
            expenses: snapshot.expenses,
            shop_settings: snapshot.settings,
            fund_transactions: snapshot.fundTransactions
        };

        const results = {};

        for (const [tableName, records] of Object.entries(tables)) {

            results[tableName] = {
                local: records.length,
                uploaded: 0
            };

            if (records.length === 0) {
                continue;
            }

            const cloudRecords = records.map(record => ({
                shop_id: SPYNET_SHOP_ID,
                id: record.id,
                data: record
            }));

            const { data, error } = await client
                .from(tableName)
                .insert(cloudRecords)
                .select("id");

            if (error) {
                throw new Error(
                    "Upload stopped at " + tableName +
                    ". " + error.message +
                    ". Previous successful uploads were not rolled back."
                );
            }

            results[tableName].uploaded = data.length;
        }

        return results;
    }

};
