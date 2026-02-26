const express = require("express");
const axios = require("axios");
const { authRequired } = require("../middleware/auth");
const { WatchItem } = require("../models/WatchItem");

const apiRouter = express.Router();

const PY_URL = process.env.PYTHON_SERVICE_URL;
const PY_TOKEN = process.env.PYTHON_INTERNAL_TOKEN;

async function callPythonPrices(q) {
  const resp = await axios.get(`${PY_URL}/internal/prices`, {
    params: { q },
    headers: { "X-Internal-Token": PY_TOKEN }
  });
  return resp.data;
}

async function callPythonHistory(product) {
  const resp = await axios.get(`${PY_URL}/internal/history`, {
    params: { product, limit: 60 },
    headers: { "X-Internal-Token": PY_TOKEN }
  });
  return resp.data;
}

apiRouter.get("/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.status(400).json({ error: "q (min 2 chars) required" });

  try {
    const prices = await callPythonPrices(q);
    return res.json(prices);
  } catch (e) {
    return res.status(502).json({ error: "Python service error", detail: e.message });
  }
});

apiRouter.get("/history", async (req, res) => {
  const product = String(req.query.product || "").trim();
  if (product.length < 2) return res.status(400).json({ error: "product required" });

  try {
    const history = await callPythonHistory(product);
    return res.json(history);
  } catch (e) {
    return res.status(502).json({ error: "Python service error", detail: e.message });
  }
});

apiRouter.get("/watchlist", authRequired, async (req, res) => {
  const items = await WatchItem.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
  return res.json({ items });
});

apiRouter.post("/watchlist", authRequired, async (req, res) => {
  const { product } = req.body || {};
  if (!product || String(product).trim().length < 2) return res.status(400).json({ error: "product required" });

  try {
    const item = await WatchItem.create({ userId: req.user.id, product: String(product).trim() });
    return res.json({ item });
  } catch (e) {
    if (String(e.message).includes("duplicate key")) {
      return res.status(409).json({ error: "Already in favorites" });
    }
    return res.status(500).json({ error: "DB error", detail: e.message });
  }
});

apiRouter.delete("/watchlist", authRequired, async (req, res) => {
  const product = String(req.query.product || "").trim();
  if (product.length < 2) return res.status(400).json({ error: "product required" });

  await WatchItem.deleteOne({ userId: req.user.id, product });
  return res.json({ ok: true });
});

module.exports = { apiRouter };
