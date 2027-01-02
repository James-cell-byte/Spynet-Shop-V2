// SPYNET SHOP V2 - CLOUD SYNCHRONIZATION

const SPYNET_SHOP_ID = "907ec473-14a7-43d9-a1d4-6f79039e361f";

let spynetRealtimeChannel = null;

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
            uploaded: 0,
            skipped: 0
        };

        if (records.length === 0) {
            continue;
        }

        // Read existing cloud IDs without changing cloud records.

        const existingIds = new Set();

        let start = 0;
        const pageSize = 1000;

        while (true) {

            const { data, error } = await client
                .from(tableName)
                .select("id")
                .eq("shop_id", SPYNET_SHOP_ID)
                .order("id", { ascending: true })
                .range(start, start + pageSize - 1);

            if (error) {
                throw new Error(
                    "Could not check existing records in " +
                    tableName + ": " + error.message
                );
            }

            for (const row of data) {
                existingIds.add(String(row.id));
            }

            if (data.length < pageSize) {
                break;
            }

            start += pageSize;
        }

        // Only prepare records that do not already exist.

        const missingRecords = records.filter(record =>
            !existingIds.has(String(record.id))
        );

        results[tableName].skipped =
            records.length - missingRecords.length;

        // Upload in small batches.

        const batchSize = 100;

        for (let i = 0; i < missingRecords.length; i += batchSize) {

            const batch = missingRecords.slice(i, i + batchSize);

            const cloudRecords = batch.map(record => ({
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
                    ". Previously uploaded records remain in the cloud. " +
                    "You can retry safely."
                );
            }

            results[tableName].uploaded += data.length;
        }
    }

        return results;
    },

    // DOWNLOAD SHOP DATA FROM CLOUD

    async downloadCloudData() {

        const client = window.supabaseClient;

        if (!client) {
            throw new Error("Supabase client not found.");
        }

        await this.testConnection();

        const tables = {
            products: "products",
            sales: "sales",
            transactions: "transactions",
            expenses: "expenses",
            settings: "shop_settings",
            fundTransactions: "fund_transactions"
        };

        const cloudData = {};

        for (const [localName, tableName] of Object.entries(tables)) {

            const records = [];

            let start = 0;
            const pageSize = 1000;

            while (true) {

                const { data, error } = await client
                    .from(tableName)
                    .select("id, data")
                    .eq("shop_id", SPYNET_SHOP_ID)
                    .order("id", { ascending: true })
                    .range(start, start + pageSize - 1);

                if (error) {
                    throw new Error(
                        "Download failed for " + tableName +
                        ": " + error.message
                    );
                }

                for (const row of data) {
                    if (row.data) {
                        records.push(row.data);
                    }
                }

                if (data.length < pageSize) {
                    break;
                }

                start += pageSize;
            }

            cloudData[localName] = records;
        }

        return await window.SpynetDB.mergeCloudData(cloudData);
    }

};
// SPYNET REALTIME LISTENER

window.SpynetCloud.startRealtime = async function() {

    const client = window.supabaseClient;

    if (!client) {
        throw new Error("Supabase client not found.");
    }

    await this.testConnection();

    // Prevent duplicate subscriptions.
    if (spynetRealtimeChannel) {
        await client.removeChannel(spynetRealtimeChannel);
        spynetRealtimeChannel = null;
    }

    const tables = [
        "products",
        "sales",
        "transactions",
        "expenses",
        "shop_settings",
        "fund_transactions"
    ];

    const channel = client.channel("spynet-shop-realtime");

    tables.forEach(tableName => {

        channel.on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: tableName,
                filter: "shop_id=eq." + SPYNET_SHOP_ID
            },
            payload => {

                console.log(
                    "SPYNET CLOUD CHANGE:",
                    tableName,
                    payload.eventType,
                    payload
                );

            }
        );

    });

    spynetRealtimeChannel = channel;

    channel.subscribe(status => {
        console.log("SPYNET REALTIME STATUS:", status);
    });

};

