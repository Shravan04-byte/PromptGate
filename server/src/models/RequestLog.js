import mongoose from "mongoose";
import { ACTIONS, DATA_TYPES } from "./Policy.js";

// Per-type summary only: never the detected values or any prompt text.
const detectionSummarySchema = new mongoose.Schema(
  {
    type: { type: String, enum: DATA_TYPES, required: true },
    count: { type: Number, required: true, min: 1 },
    action: { type: String, enum: ACTIONS, required: true }
  },
  { _id: false }
);

const requestLogSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: "ApiKey", required: true },
    provider: { type: String, required: true },
    inputLength: { type: Number, required: true },
    outputLength: { type: Number, default: 0 },
    status: { type: String, enum: ["success", "error", "blocked"], required: true },
    decision: { type: String, enum: ["allowed", "masked", "blocked"] },
    detections: { type: [detectionSummarySchema], default: [] },
    durationMs: { type: Number, required: true }
  },
  { timestamps: true }
);

export const RequestLog = mongoose.model("RequestLog", requestLogSchema);
