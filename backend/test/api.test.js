const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { createApp } = require("../src/index");
const { createStorage } = require("../src/storage");

async function startServer(storage) {
  const server = createApp(storage).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    server,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
  };
}

async function stopServer(server) {
  if (!server?.listening) return;
  server.close();
  await once(server, "close");
}

async function withDatabase(run) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "nagara-test-"));
  const filename = path.join(dataDir, "nagara.sqlite");
  let storage = createStorage({ filename });
  let running = await startServer(storage);
  const restart = async () => {
    await stopServer(running.server);
    storage.close();
    storage = createStorage({ filename });
    running = await startServer(storage);
    return running.baseUrl;
  };

  try {
    await run({ get baseUrl() { return running.baseUrl; }, restart });
  } finally {
    await stopServer(running.server);
    storage.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}

async function jsonRequest(baseUrl, route, init) {
  const response = await fetch(`${baseUrl}${route}`, init);
  const body = response.status === 204 ? null : await response.json();
  return { response, body };
}

const productInput = {
  name: "55 inch OLED",
  brand: "Samsung",
  category: "television",
  purchaseDate: "2024-01-31",
  warrantyMonths: 1,
  serialNumber: "SN-TEST-100",
  price: 62000,
};

test("products validate, persist, update, and delete through the API", async () => {
  await withDatabase(async ({ baseUrl }) => {
    const invalid = await jsonRequest(baseUrl, "/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...productInput, purchaseDate: "2025-02-29" }),
    });
    assert.equal(invalid.response.status, 400);

    const created = await jsonRequest(baseUrl, "/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productInput),
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.warrantyExpiry, "2024-02-29");
    assert.equal(created.body.serialNumber, "SN-TEST-100");

    const duplicate = await jsonRequest(baseUrl, "/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...productInput, brand: "samsung" }),
    });
    assert.equal(duplicate.response.status, 409);

    const listed = await jsonRequest(baseUrl, "/api/products");
    assert.equal(listed.body.length, 1);
    assert.equal(listed.body[0].id, created.body.id);

    const loaded = await jsonRequest(baseUrl, `/api/products/${created.body.id}`);
    assert.equal(loaded.body.name, productInput.name);

    const updated = await jsonRequest(baseUrl, `/api/products/${created.body.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...productInput, name: "Updated OLED", price: 59000 }),
    });
    assert.equal(updated.body.name, "Updated OLED");
    assert.equal(updated.body.price, 59000);

    const deleted = await jsonRequest(baseUrl, `/api/products/${created.body.id}`, { method: "DELETE" });
    assert.equal(deleted.response.status, 204);
    assert.deepEqual((await jsonRequest(baseUrl, "/api/products")).body, []);
  });
});

test("repair records and status history survive closing and reopening SQLite", async () => {
  await withDatabase(async ({ baseUrl, restart }) => {
    const product = await jsonRequest(baseUrl, "/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productInput),
    });
    const repair = await jsonRequest(baseUrl, "/api/repairs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: product.body.id,
        problem: "Screen is blank",
        advice: ["Check the display connection."],
      }),
    });
    assert.equal(repair.response.status, 201);
    assert.equal(repair.body.history.length, 1);

    const updated = await jsonRequest(baseUrl, `/api/repairs/${repair.body.id}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "in_service" }),
    });
    assert.equal(updated.body.status, "in_service");
    assert.equal(updated.body.history.length, 2);

    const newBaseUrl = await restart();
    const savedProduct = await jsonRequest(newBaseUrl, `/api/products/${product.body.id}`);
    const savedRepair = await jsonRequest(newBaseUrl, `/api/repairs/${repair.body.id}`);
    const productHistory = await jsonRequest(newBaseUrl, `/api/products/${product.body.id}/repairs`);
    assert.equal(savedProduct.body.name, productInput.name);
    assert.equal(savedRepair.body.status, "in_service");
    assert.equal(savedRepair.body.history.length, 2);
    assert.equal(savedRepair.body.advice[0], "Check the display connection.");
    assert.equal(productHistory.body.length, 1);
  });
});

test("assistant reads saved products and only returns actions after storing them", async () => {
  await withDatabase(async ({ baseUrl }) => {
    await jsonRequest(baseUrl, "/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(productInput),
    });

    const answer = await jsonRequest(baseUrl, "/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "What do I own?", products: [] }),
    });
    assert.match(answer.body.reply, /Samsung 55 inch OLED/);

    const pending = await jsonRequest(baseUrl, "/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Add my new washing machine" }),
    });
    const saved = await jsonRequest(baseUrl, "/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "IFB washing machine bought today for ₹32,000 with 2 year warranty",
        pending: pending.body.pending,
      }),
    });
    assert.equal(saved.body.effects[0].op, "create_product");
    assert.ok(saved.body.effects[0].data.id);

    const products = await jsonRequest(baseUrl, "/api/products");
    assert.equal(products.body.length, 2);
    assert.ok(products.body.some((product) => product.id === saved.body.effects[0].data.id));
  });
});
