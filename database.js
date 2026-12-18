
const DB_NAME = "SPYNET_SHOP_V2";
const DB_VERSION = 1;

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

            if (!database.objectStoreNames.contains("sales")) {
                database.createObjectStore("sales", {
                    keyPath: "id",
                    autoIncrement: true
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
        createdAt: product.createdAt
    });

    return new Promise((resolve, reject) => {
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
    });
}
window.SpynetDB = {
    openDatabase,
    addProduct,
    getProducts,
    deleteProduct,
    updateProduct
};
    
    
    
    




