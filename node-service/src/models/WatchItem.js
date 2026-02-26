const mongoose = require("mongoose");

const WatchItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    product: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

WatchItemSchema.index({ userId: 1, product: 1 }, { unique: true });

module.exports = { WatchItem: mongoose.model("WatchItem", WatchItemSchema) };
