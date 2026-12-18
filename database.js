
const DB_NAME = "SPYNET_SHOP_V2";
const DB_VERSION = 1;

let db;

function openDatabase() {
    return new Promise((resolve, reject) => {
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
            resolve(db);
        };

        request.onerror = function() {
            reject(request.error);
        };
    });
}

function getStore(storeName, mode = "readonly") {
    if (!db) {
        throw new Error("Database is not ready.");
    }

    return db.transaction(storeName, mode)
        .objectStore(storeName);
}

async function addProduct(product) {
    const store = getStore("products", "readwrite");

    return new Promise((resolve, reject) => {
        const request = store.add({
            name: product.name,
            buyingPrice: Number(product.buyingPrice),
            sellingPrice: Number(product.sellingPrice),
            quantity: Number(product.quantity),
            createdAt: new Date().toISOString()
        });

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function getProducts() {
    const store = getStore("products");

    return new Promise((resolve, reject) => {
        const request = store.getAll();

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function deleteProduct(id) {
    const store = getStore("products", "readwrite");

    return new Promise((resolve, reject) => {
        const request = store.delete(Number(id));

        request.onsuccess = () => resolve(true);
        request.onerror = () => reject(request.error);
    });
}

window.SpynetDB = {
    openDatabase,
    addProduct,
    getProducts,
    deleteProduct
};

