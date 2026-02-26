require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoose = require("mongoose");

const { authRouter } = require("./routes/auth");
const { apiRouter } = require("./routes/api");

const PORT = process.env.PORT || 8080;
const MONGO_URL = process.env.MONGO_URL;

async function main() {
  const app = express();

  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));

  app.use(cors({
    origin: process.env.CORS_ORIGIN || "*",
    credentials: true
  }));

  app.use(rateLimit({ windowMs: 60_000, max: 120 }));

  app.get("/health", (req, res) => res.json({ ok: true }));

  app.use("/api/auth", authRouter);
  app.use("/api", apiRouter);

  await mongoose.connect(MONGO_URL);
  console.log("✅ Connected to MongoDB");

  app.listen(PORT, () => console.log(`🚀 Node gateway running on :${PORT}`));
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
