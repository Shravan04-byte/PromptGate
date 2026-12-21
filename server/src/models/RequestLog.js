import mongoose from "mongoose";

const requestLogSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    apiKeyId: { type: mongoose.Schema.Types.ObjectId, ref: "ApiKey", required: true },
    provider: { type: String, required: true },
    inputLength: { type: Number, required: true },
    outputLength: { type: Number, default: 0 },
    status: { type: String, enum: ["success", "error"], required: true },
    durationMs: { type: Number, required: true }
  },
  { timestamps: true }
);

export const RequestLog = mongoose.model("RequestLog", requestLogSchema);
