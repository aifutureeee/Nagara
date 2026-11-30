const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const Database = require("better-sqlite3");
const { categoryById } = require("./catalog");
const { addMonthsISO, daysBetween, todayISO, warrantyBucket } = require("./dates");

const REPAIR_STATUSES = new Set(["requested", "acknowledged", "in_service", "ready", "completed"]);

function createStorage({
  dataDir = process.env.DATA_DIR || path.join(__dirname, "..", "data"),
  filename,
} = {}) {
  const databasePath = filename || path.join(dataDir, "nagara.sqlite");
  if (databasePath !== ":memory:") fs.mkdirSync(path.dirname(databasePath), { recursive: true });

  const db = new Database(databasePath);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
      brand TEXT NOT NULL CHECK (length(trim(brand)) BETWEEN 1 AND 80),
      category TEXT NOT NULL CHECK (category IN (
        'phone', 'laptop', 'television', 'refrigerator', 'washing_machine', 'air_conditioner'
      )),
      purchase_date TEXT NOT NULL,
      warranty_months INTEGER NOT NULL CHECK (warranty_months BETWEEN 0 AND 180),
      warranty_expiry TEXT NOT NULL,
      serial_number TEXT,
      price REAL CHECK (price IS NULL OR price >= 0),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE UNIQUE INDEX IF NOT EXISTS products_unique_serial
      ON products (lower(brand), lower(serial_number))
      WHERE serial_number IS NOT NULL AND trim(serial_number) <> '';

    CREATE TABLE IF NOT EXISTS repairs (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
      product_label TEXT NOT NULL,
      problem TEXT NOT NULL CHECK (length(trim(problem)) BETWEEN 1 AND 2000),
      status TEXT NOT NULL CHECK (status IN (
        'requested', 'acknowledged', 'in_service', 'ready', 'completed'
      )),
      advice_json TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS repairs_product_id ON repairs (product_id);
    CREATE INDEX IF NOT EXISTS repairs_created_at ON repairs (created_at DESC);

    CREATE TABLE IF NOT EXISTS repair_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      repair_id TEXT NOT NULL REFERENCES repairs(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN (
        'requested', 'acknowledged', 'in_service', 'ready', 'completed'
      )),
      changed_at TEXT NOT NULL
    );
  `);

  const productColumns = `
    id, name, brand, category, purchase_date, warranty_months, warranty_expiry,
    serial_number, price, created_at, updated_at
  `;
  const getProductStatement = db.prepare(`SELECT ${productColumns} FROM products WHERE id = ?`);
  const listProductsStatement = db.prepare(`SELECT ${productColumns} FROM products ORDER BY created_at DESC, id`);
  const getRepairStatement = db.prepare(`
    SELECT id, product_id, product_label, problem, status, advice_json, created_at, updated_at
    FROM repairs WHERE id = ?
  `);
  const historyStatement = db.prepare(`
    SELECT status, changed_at FROM repair_history WHERE repair_id = ? ORDER BY id
  `);
  const listRepairsStatement = db.prepare(`
    SELECT id, product_id, product_label, problem, status, advice_json, created_at, updated_at
    FROM repairs ORDER BY created_at DESC, id
  `);

  function mapProduct(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      brand: row.brand,
      category: row.category,
      purchaseDate: row.purchase_date,
      warrantyMonths: row.warranty_months,
      warrantyExpiry: row.warranty_expiry,
      serialNumber: row.serial_number || "",
      price: row.price === null ? null : Number(row.price),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  function mapRepair(row) {
    if (!row) return null;
    return {
      id: row.id,
      productId: row.product_id,
      productLabel: row.product_label,
      problem: row.problem,
      status: row.status,
      advice: row.advice_json ? JSON.parse(row.advice_json) : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      history: historyStatement.all(row.id).map((event) => ({
        status: event.status,
        at: event.changed_at,
      })),
    };
  }

  function createProduct(product) {
    const id = randomUUID();
    const now = new Date().toISOString();
    const expiry = addMonthsISO(product.purchaseDate, product.warrantyMonths);
    db.prepare(`
      INSERT INTO products (${productColumns})
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      product.name,
      product.brand,
      product.category,
      product.purchaseDate,
      product.warrantyMonths,
      expiry,
      product.serialNumber,
      product.price,
      now,
      now,
    );
    return mapProduct(getProductStatement.get(id));
  }

  function updateProduct(id, product) {
    const now = new Date().toISOString();
    const expiry = addMonthsISO(product.purchaseDate, product.warrantyMonths);
    const result = db.prepare(`
      UPDATE products
      SET name = ?, brand = ?, category = ?, purchase_date = ?, warranty_months = ?,
          warranty_expiry = ?, serial_number = ?, price = ?, updated_at = ?
      WHERE id = ?
    `).run(
      product.name,
      product.brand,
      product.category,
      product.purchaseDate,
      product.warrantyMonths,
      expiry,
      product.serialNumber,
      product.price,
      now,
      id,
    );
    return result.changes ? mapProduct(getProductStatement.get(id)) : null;
  }

  function createRepair({ productId, problem, advice }) {
    const product = productId ? getProductStatement.get(productId) : null;
    if (productId && !product) return null;

    const id = randomUUID();
    const now = new Date().toISOString();
    const productLabel = product ? `${product.brand} ${product.name}` : "Unlisted product";
    const adviceJson = advice ? JSON.stringify(advice) : null;
    const insertRepair = db.prepare(`
      INSERT INTO repairs (id, product_id, product_label, problem, status, advice_json, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'requested', ?, ?, ?)
    `);
    const insertHistory = db.prepare(`
      INSERT INTO repair_history (repair_id, status, changed_at) VALUES (?, 'requested', ?)
    `);
    db.transaction(() => {
      insertRepair.run(id, productId || null, productLabel, problem, adviceJson, now, now);
      insertHistory.run(id, now);
    })();

    return mapRepair(getRepairStatement.get(id));
  }

  function updateRepairStatus(id, status) {
    if (!REPAIR_STATUSES.has(status)) return null;
    const now = new Date().toISOString();
    const update = db.prepare("UPDATE repairs SET status = ?, updated_at = ? WHERE id = ?");
    const insertHistory = db.prepare(`
      INSERT INTO repair_history (repair_id, status, changed_at) VALUES (?, ?, ?)
    `);
    db.transaction(() => {
      const result = update.run(status, now, id);
      if (result.changes) insertHistory.run(id, status, now);
    })();
    return mapRepair(getRepairStatement.get(id));
  }

  return {
    close() {
      db.close();
    },
    ping() {
      return db.prepare("SELECT 1 AS ok").get().ok === 1;
    },
    listProducts() {
      return listProductsStatement.all().map(mapProduct);
    },
    getProduct(id) {
      return mapProduct(getProductStatement.get(id));
    },
    createProduct,
    updateProduct,
    deleteProduct(id) {
      return db.prepare("DELETE FROM products WHERE id = ?").run(id).changes > 0;
    },
    listRepairs(productId) {
      const rows = productId
        ? db.prepare(`
            SELECT id, product_id, product_label, problem, status, advice_json, created_at, updated_at
            FROM repairs WHERE product_id = ? ORDER BY created_at DESC, id
          `).all(productId)
        : listRepairsStatement.all();
      return rows.map(mapRepair);
    },
    getRepair(id) {
      return mapRepair(getRepairStatement.get(id));
    },
    createRepair,
    updateRepairStatus,
    transaction(callback) {
      return db.transaction(callback)();
    },
    assistantProducts(today = todayISO()) {
      return listProductsStatement.all().map((row) => {
        const product = mapProduct(row);
        const daysLeft = daysBetween(today, product.warrantyExpiry);
        return {
          ...product,
          displayName: `${product.brand} ${product.name}`,
          model: product.name,
          categoryLabel: categoryById(product.category).label,
          purchasePrice: product.price,
          warrantyStatus: warrantyBucket(product.warrantyExpiry, today),
          daysLeft,
        };
      });
    },
  };
}

module.exports = { createStorage, REPAIR_STATUSES };
