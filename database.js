
const DB_NAME = "SPYNET_SHOP_V2";
const DB_VERSION = 4;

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
        buyingPrice: Number(product.buyingPrice),
        sellingPrice: Number(product.sellingPrice),
        quantity: Number(product.quantity),
minimumStock: Number(product.minimumStock),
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
        buyingPrice: Number(product.buyingPrice),
        sellingPrice: Number(product.sellingPrice),
        quantity: Number(product.quantity),
minimumStock: Number(product.minimumStock ?? 5),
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
async function saveSettings(settings) {
    const database = await getStoreReady();

    const transaction = database.transaction("settings", "readwrite");
    const store = transaction.objectStore("settings");

    store.put({
        id: "shopSettings",
        shopName: settings.shopName,
        ownerName: settings.ownerName,
        shopPhone: settings.shopPhone,
        reinvestment: Number(settings.reinvestment),
        emergency: Number(settings.emergency),
        businessExpenses: Number(settings.businessExpenses)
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
        backup.settings !== null &&
        backup.settings !== undefined &&
        typeof backup.settings !== "object"
    ) {
        throw new Error("Invalid settings in backup.");
    }

    const database = await getStoreReady();

    return new Promise((resolve, reject) => {
        const transaction = database.transaction(
            ["products", "sales", "expenses", "settings"],
            "readwrite"
        );

        const products = transaction.objectStore("products");
        const sales = transaction.objectStore("sales");
        const expenses = transaction.objectStore("expenses");
        const settings = transaction.objectStore("settings");

        products.clear();
        sales.clear();
        expenses.clear();
        settings.clear();

        backup.products.forEach(item => products.put(item));
        backup.sales.forEach(item => sales.put(item));
        backup.expenses.forEach(item => expenses.put(item));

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
window.SpynetDB = {
    openDatabase,
    addProduct,
    getProducts,
    deleteProduct,
    updateProduct,
    recordSale,
    addExpense,
        getExpenses,
   updateExpense,
deleteExpense, 
    getSales,
       saveSettings,
    getSettings,
    restoreShopData
}; 
    

    
    
    

    
    
    
    
    
        
    
    
    
    
    

    
    
    
    
    
    

    
    
    
    
    

    
    
    
    




