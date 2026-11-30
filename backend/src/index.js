const cors = require("cors");
const express = require("express");
const { buildAdvice } = require("./advice");
const { interpret } = require("./assistant");
const { CATEGORIES, STATUSES, categoryById } = require("./catalog");
const { CITIES, DISCLAIMER, findCentres } = require("./centres");
const { isRealISODate, todayISO } = require("./dates");
const { createStorage, REPAIR_STATUSES } = require("./storage");

const WARRANTY_STATUSES = new Set(["active", "expiring", "expired"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function badRequest(response, message) {
  return response.status(400).json({ error: { message } });
}

function validateProduct(body) {
  if (!isRecord(body)) return { error: "Product details must be sent as an object." };
  if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
    return { error: "Product name is required and must be 100 characters or fewer." };
  }
  if (typeof body.brand !== "string" || !body.brand.trim() || body.brand.trim().length > 80) {
    return { error: "Brand is required and must be 80 characters or fewer." };
  }
  if (!categoryById(body.category)) return { error: "Choose a valid product category." };
  if (!isRealISODate(body.purchaseDate) || body.purchaseDate > todayISO()) {
    return { error: "Purchase date must be a real date that is not in the future." };
  }
  if (!Number.isInteger(body.warrantyMonths) || body.warrantyMonths < 0 || body.warrantyMonths > 180) {
    return { error: "Warranty duration must be a whole number between 0 and 180 months." };
  }
  if (body.serialNumber != null
      && (typeof body.serialNumber !== "string" || body.serialNumber.trim().length > 100)) {
    return { error: "Serial number must be text of 100 characters or fewer." };
  }
  if (body.price != null
      && (typeof body.price !== "number" || !Number.isFinite(body.price) || body.price < 0 || body.price > 100000000)) {
    return { error: "Price must be a number from 0 to 100,000,000, or left blank." };
  }
  return {
    value: {
      name: body.name.trim(),
      brand: body.brand.trim(),
      category: body.category,
      purchaseDate: body.purchaseDate,
      warrantyMonths: body.warrantyMonths,
      serialNumber: typeof body.serialNumber === "string" && body.serialNumber.trim()
        ? body.serialNumber.trim()
        : null,
      price: body.price == null ? null : body.price,
    },
  };
}

function validateRepair(body) {
  if (!isRecord(body)) return { error: "Repair details must be sent as an object." };
  if (typeof body.problem !== "string" || !body.problem.trim() || body.problem.trim().length > 2000) {
    return { error: "Describe the repair issue in 2,000 characters or fewer." };
  }
  if (body.productId != null && (typeof body.productId !== "string" || !body.productId.trim())) {
    return { error: "Product ID must be a text value or null." };
  }
  if (body.advice !== undefined
      && (!Array.isArray(body.advice)
        || body.advice.length > 20
        || !body.advice.every((step) => typeof step === "string" && step.length <= 1000))) {
    return { error: "Repair advice must be a list of up to 20 text steps." };
  }
  return {
    value: {
      productId: body.productId || null,
      problem: body.problem.trim(),
      advice: body.advice,
    },
  };
}

function createApp(storage = createStorage()) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "64kb" }));

  app.get("/api/health", (_request, response) => {
    response.json({ status: storage.ping() ? "ok" : "unavailable" });
  });

  app.get("/api/catalog", (_request, response) => {
    response.json({ categories: CATEGORIES, statuses: STATUSES });
  });

  app.get("/api/products", (_request, response) => {
    response.json(storage.listProducts());
  });

  app.post("/api/products", (request, response) => {
    const parsed = validateProduct(request.body);
    if (parsed.error) return badRequest(response, parsed.error);
    return response.status(201).json(storage.createProduct(parsed.value));
  });

  app.get("/api/products/:productId/repairs", (request, response) => {
    if (!storage.getProduct(request.params.productId)) {
      return response.status(404).json({ error: { message: "Product not found." } });
    }
    return response.json(storage.listRepairs(request.params.productId));
  });

  app.get("/api/products/:productId", (request, response) => {
    const product = storage.getProduct(request.params.productId);
    if (!product) return response.status(404).json({ error: { message: "Product not found." } });
    return response.json(product);
  });

  app.put("/api/products/:productId", (request, response) => {
    const parsed = validateProduct(request.body);
    if (parsed.error) return badRequest(response, parsed.error);
    const product = storage.updateProduct(request.params.productId, parsed.value);
    if (!product) return response.status(404).json({ error: { message: "Product not found." } });
    return response.json(product);
  });

  app.delete("/api/products/:productId", (request, response) => {
    if (!storage.deleteProduct(request.params.productId)) {
      return response.status(404).json({ error: { message: "Product not found." } });
    }
    return response.status(204).end();
  });

  app.get("/api/repairs", (request, response) => {
    const { productId } = request.query;
    if (productId !== undefined && typeof productId !== "string") {
      return badRequest(response, "Product ID must be a single text value.");
    }
    if (productId && !storage.getProduct(productId)) {
      return response.status(404).json({ error: { message: "Product not found." } });
    }
    return response.json(storage.listRepairs(productId));
  });

  app.post("/api/repairs", (request, response) => {
    const parsed = validateRepair(request.body);
    if (parsed.error) return badRequest(response, parsed.error);
    const repair = storage.createRepair(parsed.value);
    if (!repair) return response.status(404).json({ error: { message: "Product not found." } });
    return response.status(201).json(repair);
  });

  app.patch("/api/repairs/:repairId/status", (request, response) => {
    if (!isRecord(request.body) || !REPAIR_STATUSES.has(request.body.status)) {
      return badRequest(response, "Choose a valid repair status.");
    }
    const repair = storage.updateRepairStatus(request.params.repairId, request.body.status);
    if (!repair) return response.status(404).json({ error: { message: "Repair request not found." } });
    return response.json(repair);
  });

  app.get("/api/repairs/:repairId", (request, response) => {
    const repair = storage.getRepair(request.params.repairId);
    if (!repair) return response.status(404).json({ error: { message: "Repair request not found." } });
    return response.json(repair);
  });

  function listCentres(request, response) {
    const { city, brand, category } = request.query;
    if (city && !CITIES.includes(city)) {
      return badRequest(response, `Unknown city. Choose one of: ${CITIES.join(", ")}.`);
    }
    if (category && !categoryById(category)) {
      return badRequest(response, "Unknown product category.");
    }
    if (brand && (typeof brand !== "string" || brand.length > 100)) {
      return badRequest(response, "Brand must be a text value of 100 characters or fewer.");
    }

    return response.json({
      centres: findCentres({ city, brand, category }),
      cities: CITIES,
      disclaimer: DISCLAIMER,
    });
  }

  app.get("/api/centres", listCentres);
  app.get("/api/centers", listCentres);

  app.post("/api/advice", (request, response) => {
    const { problem, product } = request.body || {};
    if (typeof problem !== "string" || !problem.trim() || problem.length > 2000) {
      return badRequest(response, "Problem must be a non-empty text value of 2,000 characters or fewer.");
    }
    if (!isRecord(product)
        || typeof product.brand !== "string"
        || typeof product.model !== "string"
        || !categoryById(product.category)
        || !WARRANTY_STATUSES.has(product.warrantyStatus)) {
      return badRequest(response, "Product must include a brand, model, known category, and warranty status.");
    }

    return response.json({ steps: buildAdvice(problem.trim(), product, product.warrantyStatus) });
  });

  app.post("/api/assistant", (request, response) => {
    const body = request.body;
    if (!isRecord(body) || typeof body.message !== "string" || body.message.length > 2000) {
      return badRequest(response, "Send a message as text, up to 2,000 characters.");
    }
    if (body.household !== undefined && !isRecord(body.household)) {
      return badRequest(response, "Household must be an object.");
    }
    if (body.pending !== undefined && body.pending !== null && !isRecord(body.pending)) {
      return badRequest(response, "Pending conversation state must be an object or null.");
    }

    const household = body.household || {};
    if ((household.name !== undefined && typeof household.name !== "string")
        || (household.city !== undefined && !CITIES.includes(household.city))) {
      return badRequest(response, "Household name must be text and city must be a supported city.");
    }

    const today = todayISO();
    const answer = interpret(body.message, {
      today,
      products: storage.assistantProducts(today),
      household: {
        name: household.name || "your household",
        city: household.city || CITIES[0],
      },
      pending: body.pending || null,
    });

    const effects = storage.transaction(() => answer.effects.map((effect) => {
      if (effect.op === "create_product") {
        const data = effect.data;
        const parsed = validateProduct({
          name: data.model,
          brand: data.brand,
          category: data.category,
          purchaseDate: data.purchaseDate,
          warrantyMonths: data.warrantyMonths,
          serialNumber: data.serialNumber,
          price: data.purchasePrice,
        });
        if (parsed.error) throw new Error(`Assistant proposed an invalid product: ${parsed.error}`);
        const product = storage.createProduct(parsed.value);
        return { ...effect, data: { ...data, id: product.id } };
      }
      if (effect.op === "create_repair") {
        const parsed = validateRepair(effect.data);
        if (parsed.error) throw new Error(`Assistant proposed an invalid repair: ${parsed.error}`);
        const repair = storage.createRepair(parsed.value);
        if (!repair) throw new Error("Assistant repair refers to a product that does not exist.");
        return { ...effect, data: { ...effect.data, id: repair.id } };
      }
      throw new Error(`Assistant proposed an unsupported action: ${effect.op}`);
    }));

    return response.json({ ...answer, effects });
  });

  app.use((_request, response) => {
    response.status(404).json({ error: { message: "API route not found." } });
  });

  app.use((error, _request, response, _next) => {
    if (response.headersSent) return;

    const duplicateSerial = error.code === "SQLITE_CONSTRAINT_UNIQUE";
    const status = duplicateSerial ? 409
      : Number.isInteger(error.status) && error.status >= 400 && error.status < 500
        ? error.status
        : 500;
    if (status >= 500) console.error("API request failed:", error);

    const message = duplicateSerial
      ? "A product with this brand and serial number already exists."
      : status === 413
        ? "Request body is too large."
        : status === 400
          ? "Request body must be valid JSON."
          : "An unexpected server error occurred.";
    response.status(status).json({ error: { message } });
  });

  return app;
}

function configuredPort(value = process.env.PORT) {
  const port = value === undefined ? 3001 : Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number between 1 and 65535.");
  }
  return port;
}

if (require.main === module) {
  const storage = createStorage();
  const port = configuredPort();
  const server = createApp(storage).listen(port, () => {
    console.log(`Nagara API listening on port ${port}`);
  });
  server.on("error", (error) => {
    console.error("Could not start the Nagara API:", error.message);
    storage.close();
    process.exitCode = 1;
  });
  const shutdown = () => {
    server.close(() => storage.close());
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

module.exports = { createApp, configuredPort };
