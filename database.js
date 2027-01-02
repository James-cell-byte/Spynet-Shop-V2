
const DB_NAME = "SPYNET_SHOP_V2";
const DB_VERSION = 5;

let db = null;
let openingPromise = null;

function openDatabase() {
    if (db) return Promise.resolve(db);
    if (openingPromise) return openingPromise;

    openingPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = function(event) {
            const database = event.target.result;

            if (!database.objectStoreNames.contains("products")) {
                database.createObjectStore("products", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }

           if (!database.objectStoreNames.contains("transactions")) {
    database.createObjectStore("transactions", {
        keyPath: "id",
        autoIncrement: true
    });
           }
            if (!database.objectStoreNames.contains("sales")) {
                database.createObjectStore("sales", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }

                      if (!database.objectStoreNames.contains("settings")) {
                database.createObjectStore("settings", {
                    keyPath: "id"
                });
                      }  
            if (!database.objectStoreNames.contains("expenses")) {
                database.createObjectStore("expenses", {
                    keyPath: "id",
                    autoIncrement: true
                });
            }
       if (!database.objectStoreNames.contains("fundTransactions")) {
    database.createObjectStore("fundTransactions", {
        keyPath: "id",
        autoIncrement: true
    });
       }
        };

        request.onsuccess = function(event) {
            db = event.target.result;

            db.onversionchange = function() {
                db.close();
                db = null;
                openingPromise = null;
            };

            resolve(db);
        };

        request.onerror = function() {
            openingPromise = null;
            reject(request.error);
        };
    });

    return openingPromise;
}

async function getStoreReady() {
    await openDatabase();
    return db;
}

async function addProduct(product) {
    const database = await getStoreReady();
    const transaction = database.transaction("products", "readwrite");
    const store = transaction.objectStore("products");

    const request = store.add({
        name: product.name,
        category: product.category || "Other",
        buyingPrice: Number(product.buyingPrice),
        sellingPrice: Number(product.sellingPrice),
        quantity: Number(product.quantity),
minimumStock: Number(product.minimumStock),
image: product.image || "",
createdAt: new Date().toISOString()
        
    });

    return new Promise((resolve, reject) => {
        let productId;

        request.onsuccess = () => {
            productId = request.result;
        };

        transaction.oncomplete = () => {
            resolve(productId);
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(transaction.error || new Error("Saving was cancelled."));
        };
    });
}

async function getProducts() {
    const database = await getStoreReady();
    const transaction = database.transaction("products", "readonly");
    const request = transaction.objectStore("products").getAll();

    return new Promise((resolve, reject) => {
        let products;

        request.onsuccess = () => {
            products = request.result;
        };

        transaction.oncomplete = () => {
            resolve(products || []);
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(transaction.error || new Error("Reading was cancelled."));
        };
    });
}

async function deleteProduct(id) {
    const database = await getStoreReady();
    const transaction = database.transaction("products", "readwrite");

    transaction.objectStore("products").delete(Number(id));

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}
async function updateProduct(product) {
    const database = await getStoreReady();
    const transaction = database.transaction("products", "readwrite");
    const store = transaction.objectStore("products");

    store.put({
        id: Number(product.id),
        name: product.name,
       category: product.category || "Other",
        buyingPrice: Number(product.buyingPrice),
        sellingPrice: Number(product.sellingPrice),
        quantity: Number(product.quantity),
  minimumStock: Number(product.minimumStock ?? 5),
image: product.image || "",
createdAt: product.createdAt      
    });

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}
async function recordSale(productId, quantity) {
    const database = await getStoreReady();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            ["products", "sales"],
            "readwrite"
        );

        const productStore = transaction.objectStore("products");
        const salesStore = transaction.objectStore("sales");

        let savedSale;

        const request = productStore.get(Number(productId));

        request.onsuccess = function() {
            const product = request.result;

            if (!product) {
                transaction.abort();
                reject(new Error("Product not found."));
                return;
            }

            const soldQuantity = Number(quantity);

            if (!Number.isInteger(soldQuantity) || soldQuantity <= 0) {
                transaction.abort();
                reject(new Error("Invalid sale quantity."));
                return;
            }

            if (soldQuantity > product.quantity) {
                transaction.abort();
                reject(new Error("Insufficient stock."));
                return;
            }

            const total = product.sellingPrice * soldQuantity;
            const profit = (product.sellingPrice - product.buyingPrice) * soldQuantity;

            product.quantity -= soldQuantity;

            productStore.put(product);

            savedSale = {
                productId: product.id,
                productName: product.name,
                quantity: soldQuantity,
                buyingPrice: product.buyingPrice,
                sellingPrice: product.sellingPrice,
                total: total,
                profit: profit,
                date: new Date().toISOString()
            };

            salesStore.add(savedSale);
        };

        transaction.oncomplete = function() {
            resolve(savedSale);
        };

        transaction.onerror = function() {
            reject(transaction.error);
        };

        transaction.onabort = function() {
            reject(transaction.error || new Error("Sale was cancelled."));
        };
    });
}

async function addExpense(expense) {
    const database = await getStoreReady();

    const transaction = database.transaction("expenses", "readwrite");
    const store = transaction.objectStore("expenses");

    const request = store.add({
        description: expense.description,
        amount: Number(expense.amount),
        date: new Date().toISOString()
    });

    return new Promise((resolve, reject) => {
        let expenseId;

        request.onsuccess = function() {
            expenseId = request.result;
        };

        transaction.oncomplete = function() {
            resolve(expenseId);
        };

        transaction.onerror = function() {
            reject(transaction.error);
        };

        transaction.onabort = function() {
            reject(transaction.error || new Error("Saving expense was cancelled."));
        };
    });
}

async function getExpenses() {
    const database = await getStoreReady();

    const transaction = database.transaction("expenses", "readonly");
    const request = transaction.objectStore("expenses").getAll();

    return new Promise((resolve, reject) => {
        let expenses;

        request.onsuccess = function() {
            expenses = request.result;
        };

        transaction.oncomplete = function() {
            resolve(expenses || []);
        };

        transaction.onerror = function() {
            reject(transaction.error);
        };

        transaction.onabort = function() {
            reject(transaction.error || new Error("Reading expenses was cancelled."));
        };
    });
}
async function updateExpense(expense) {
    const database = await getStoreReady();

    const transaction = database.transaction("expenses", "readwrite");
    const store = transaction.objectStore("expenses");

    store.put({
        id: Number(expense.id),
        description: expense.description,
        amount: Number(expense.amount),
        date: expense.date
    });

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

async function deleteExpense(id) {
    const database = await getStoreReady();

    const transaction = database.transaction("expenses", "readwrite");
    const store = transaction.objectStore("expenses");

    store.delete(Number(id));

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}
    

    
    


        
        
        
        
    

    

    
    

    

    
        
        
        


    
        
        
        
    

async function getSales() {
    const database = await getStoreReady();

    const transaction = database.transaction("sales", "readonly");
    const request = transaction.objectStore("sales").getAll();

    return new Promise((resolve, reject) => {
        let sales;

        request.onsuccess = function() {
            sales = request.result;
        };

        transaction.oncomplete = function() {
            resolve(sales || []);
        };

        transaction.onerror = function() {
            reject(transaction.error);
        };

        transaction.onabort = function() {
            reject(transaction.error || new Error("Reading sales was cancelled."));
        };
    });
}
async function getTransactions() {
    const database = await getStoreReady();

    const transaction = database.transaction(
        "transactions",
        "readonly"
    );

    const request = transaction.objectStore("transactions").getAll();

    return new Promise((resolve, reject) => {
        request.onsuccess = function() {
            resolve(request.result || []);
        };

        request.onerror = function() {
            reject(request.error);
        };

        transaction.onabort = function() {
            reject(transaction.error || new Error("Reading transactions was cancelled."));
        };
    });
}
async function recordBasketSale(items) {
    if (!Array.isArray(items) || items.length === 0) {
        throw new Error("Your basket is empty.");
    }

    const productIds = items.map(item => Number(item.productId));

    if (
        productIds.some(id => !Number.isSafeInteger(id) || id <= 0) ||
        new Set(productIds).size !== productIds.length
    ) {
        throw new Error("Invalid or duplicate basket products.");
    }

    const database = await getStoreReady();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            ["products", "sales", "transactions"],
            "readwrite"
        );

        const productStore = transaction.objectStore("products");
        const salesStore = transaction.objectStore("sales");
        const transactionStore = transaction.objectStore("transactions");

        let savedTransaction;
        let validationError = null;

        const request = productStore.getAll();

        request.onsuccess = function() {
            try {
                const products = request.result;
                const preparedItems = [];

                let total = 0;
                let totalCost = 0;
                let totalProfit = 0;

                for (const item of items) {
                    const productId = Number(item.productId);
                    const quantity = Number(item.quantity);

                    const product = products.find(
                        p => Number(p.id) === productId
                    );

                    if (!product) {
                        throw new Error("A basket product was not found.");
                    }

                    if (!Number.isFinite(quantity) || quantity <= 0) {
                        throw new Error("Invalid product quantity.");
                    }

                    const stock = Number(product.quantity);
                    const buyingPrice = Number(product.buyingPrice);
                    const sellingPrice = Number(product.sellingPrice);

                    if (
                        !Number.isFinite(stock) ||
                        !Number.isFinite(buyingPrice) ||
                        !Number.isFinite(sellingPrice) ||
                        buyingPrice < 0 ||
                        sellingPrice < 0
                    ) {
                        throw new Error("Invalid product stock or price.");
                    }

                    if (quantity > stock) {
                        throw new Error(
                            "Insufficient stock for " + product.name
                        );
                    }

                    const lineTotal = sellingPrice * quantity;
                    const lineCost = buyingPrice * quantity;
                    const lineProfit = lineTotal - lineCost;

                    product.quantity = stock - quantity;

                    preparedItems.push({
                        productId: product.id,
                        productName: product.name,
                        quantity: quantity,
                        unit: product.unit || "piece",
                        buyingPrice: buyingPrice,
                        sellingPrice: sellingPrice,
                        total: lineTotal,
                        profit: lineProfit
                    });

                    total += lineTotal;
                    totalCost += lineCost;
                    totalProfit += lineProfit;
                }

                const saleDate = new Date().toISOString();

                savedTransaction = {
                    date: saleDate,
                    items: preparedItems,
                    total: total,
                    cost: totalCost,
                    profit: totalProfit
                };

                const saveRequest = transactionStore.add(
                    savedTransaction
                );

                saveRequest.onsuccess = function() {
                    const transactionId = saveRequest.result;
                    savedTransaction.id = transactionId;

                    preparedItems.forEach(item => {
                        const product = products.find(
                            p => Number(p.id) === Number(item.productId)
                        );

                        productStore.put(product);

                        salesStore.add({
                            ...item,
                            transactionId: transactionId,
                            date: saleDate
                        });
                    });
                };

            } catch (error) {
                validationError = error;
                transaction.abort();
            }
        };

        transaction.oncomplete = function() {
            resolve(savedTransaction);
        };

        transaction.onerror = function() {
            reject(validationError || transaction.error);
        };

        transaction.onabort = function() {
            reject(
                validationError ||
                transaction.error ||
                new Error("Basket sale was cancelled.")
            );
        };
    });
}

async function saveSettings(settings) {
    const database = await getStoreReady();

    const transaction = database.transaction("settings", "readwrite");
    const store = transaction.objectStore("settings");

    store.put({
        id: "shopSettings",
        shopName: settings.shopName,
        ownerName: settings.ownerName,
        shopPhone: settings.shopPhone,

        existingShopInvestment: Number(settings.existingShopInvestment),
        nextBusinessFund: Number(settings.nextBusinessFund),
        emergencyReserve: Number(settings.emergencyReserve),
        ownerAllocation: Number(settings.ownerAllocation)
    });

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

async function getSettings() {
    const database = await getStoreReady();

    const transaction = database.transaction("settings", "readonly");
    const request = transaction.objectStore("settings").get("shopSettings");

    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || null);
        request.onerror = () => reject(request.error);
    });
}

async function addFundTransaction(entry) {
    const validFunds = [
        "shopInvestment",
        "nextBusiness",
        "emergency",
        "owner"
    ];

    const validTypes = [
        "allocation",
        "contribution",
        "withdrawal"
    ];

    const fund = String(entry.fund || "");
    const type = String(entry.type || "");
    const amount = Number(entry.amount);

    if (!validFunds.includes(fund)) {
        throw new Error("Invalid fund.");
    }

    if (!validTypes.includes(type)) {
        throw new Error("Invalid transaction type.");
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Enter a valid amount.");
    }

    const database = await getStoreReady();
    const transaction = database.transaction(
        "fundTransactions",
        "readwrite"
    );

    const request = transaction.objectStore("fundTransactions").add({
        fund: fund,
        type: type,
        amount: amount,
        date: entry.date || new Date().toISOString(),
        reason: String(entry.reason || "")
    });

    return new Promise((resolve, reject) => {
    let savedId;

    request.onsuccess = () => {
        savedId = request.result;
    };

    transaction.oncomplete = () => {
        resolve(savedId);
    };

    transaction.onerror = () => reject(transaction.error);

    transaction.onabort = () => {
        reject(transaction.error || new Error("Saving fund transaction failed."));
    };
});
}

async function getFundTransactions() {
    const database = await getStoreReady();

    const transaction = database.transaction(
        "fundTransactions",
        "readonly"
    );

    const request = transaction.objectStore("fundTransactions").getAll();

    return new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
        transaction.onabort = () => reject(transaction.error);
    });
}

async function clearTestData() {
    const database = await getStoreReady();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            ["products", "sales", "transactions", "expenses"],
            "readwrite"
        );

        transaction.objectStore("products").clear();
        transaction.objectStore("sales").clear();
        transaction.objectStore("transactions").clear();
        transaction.objectStore("expenses").clear();

        transaction.oncomplete = () => resolve(true);

        transaction.onerror = () => reject(transaction.error);

        transaction.onabort = () => reject(
            transaction.error || new Error("Test data reset was cancelled.")
        );
    });
}


async function restoreShopData(backup) {
    if (!backup || backup.app !== "SPYNET SHOP V2") {
        throw new Error("Invalid Spynet Shop backup file.");
    }

    if (
        !Array.isArray(backup.products) ||
        !Array.isArray(backup.sales) ||
        !Array.isArray(backup.expenses)
    ) {
        throw new Error("Backup data is incomplete.");
    }

    if (
        backup.transactions !== undefined &&
        !Array.isArray(backup.transactions)
    ) {
        throw new Error("Invalid transactions in backup.");
    }

    if (
        backup.fundTransactions !== undefined &&
        !Array.isArray(backup.fundTransactions)
    ) {
        throw new Error("Invalid fund transactions in backup.");
    }

    if (
        backup.settings !== null &&
        backup.settings !== undefined &&
        (
            typeof backup.settings !== "object" ||
            Array.isArray(backup.settings)
        )
    ) {
        throw new Error("Invalid settings in backup.");
    }

    const database = await getStoreReady();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            [
                "products",
                "sales",
                "expenses",
                "settings",
                "transactions",
                "fundTransactions"
            ],
            "readwrite"
        );

        const products = transaction.objectStore("products");
        const sales = transaction.objectStore("sales");
        const expenses = transaction.objectStore("expenses");
        const settings = transaction.objectStore("settings");
        const transactions = transaction.objectStore("transactions");
        const fundTransactions = transaction.objectStore("fundTransactions");

        products.clear();
        sales.clear();
        expenses.clear();
        settings.clear();
        transactions.clear();
        fundTransactions.clear();

        backup.products.forEach(item => products.put(item));
        backup.sales.forEach(item => sales.put(item));
        backup.expenses.forEach(item => expenses.put(item));

        (backup.transactions || []).forEach(item => {
            transactions.put(item);
        });

        (backup.fundTransactions || []).forEach(item => {
            fundTransactions.put(item);
        });

        if (backup.settings) {
            settings.put(backup.settings);
        }

        transaction.oncomplete = () => resolve(true);

        transaction.onerror = () => reject(transaction.error);

        transaction.onabort = () => reject(
            transaction.error || new Error("Restore was cancelled.")
        );
    });
}
 
        
    


        
        
        
    
        
    


        
        
        
    
        
    

    


        
        
        

        
        
    
        

        
    
        

        
        
        

        

        


async function mergeCloudData(cloudData) {

    const storeMap = {
        products: cloudData.products,
        sales: cloudData.sales,
        transactions: cloudData.transactions,
        expenses: cloudData.expenses,
        settings: cloudData.settings,
        fundTransactions: cloudData.fundTransactions
    };

    // Validate all incoming records before changing local data.

    for (const [storeName, records] of Object.entries(storeMap)) {

        if (!Array.isArray(records)) {
            throw new Error("Invalid cloud records for " + storeName);
        }

        for (const record of records) {
            if (
                !record ||
                typeof record !== "object" ||
                record.id === undefined ||
                record.id === null
            ) {
                throw new Error(
                    "Invalid record ID in " + storeName
                );
            }
        }
    }

    const database = await getStoreReady();

    return new Promise((resolve, reject) => {

        const storeNames = Object.keys(storeMap);

        const transaction = database.transaction(
            storeNames,
            "readwrite"
        );

        const results = {};

        for (const storeName of storeNames) {

            results[storeName] = {
                downloaded: 0,
                skipped: 0
            };

            const store = transaction.objectStore(storeName);

            for (const record of storeMap[storeName]) {

                const request = store.get(record.id);

                request.onsuccess = function() {

                    if (request.result !== undefined) {

                        results[storeName].skipped++;

                    } else {

                        store.add(record);

                        results[storeName].downloaded++;
                    }
                };
            }
        }

        transaction.oncomplete = () => {
            resolve(results);
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(
                transaction.error ||
                new Error("Cloud data merge was cancelled.")
            );
        };
    });
}
        
        
async function getAllDataSnapshot() {
    const database = await getStoreReady();

    const storeNames = [
        "products",
        "sales",
        "transactions",
        "expenses",
        "settings",
        "fundTransactions"
    ];

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            storeNames,
            "readonly"
        );

        const snapshot = {};

        storeNames.forEach(name => {
            const request = transaction.objectStore(name).getAll();

            request.onsuccess = () => {
                snapshot[name] = request.result || [];
            };

            request.onerror = () => {
                reject(request.error);
            };
        });

        transaction.oncomplete = () => {
            resolve(snapshot);
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(transaction.error);
        };
    });
}        
    

window.SpynetDB = {
    openDatabase,
    addProduct,
    getProducts,
    deleteProduct,
    updateProduct,
    recordSale,
    recordBasketSale,
    addExpense,
    getExpenses,
    updateExpense,
    deleteExpense,
    getSales,
    getTransactions,
    saveSettings,
    getSettings,
    addFundTransaction,
    getFundTransactions,
    getAllDataSnapshot,
    mergeCloudData,
    restoreShopData,
    clearTestData,

};
    

    
    
    

    
    
    
    
    
        
    
    
    
    
    

    
    
    
    
    
    

    
    
    
    
    

    
    
    
    




