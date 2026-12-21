import mongoose from "mongoose";

export const DATA_TYPES = Object.freeze(["aadhaar", "pan", "upi", "ifsc", "mobile", "email"]);
export const ACTIONS = Object.freeze(["allow", "mask", "block"]);
export const DEFAULT_RULES = Object.freeze({
  aadhaar: "block",
  pan: "mask",
  upi: "mask",
  ifsc: "mask",
  mobile: "mask",
  email: "mask"
});

const rulesSchema = new mongoose.Schema(
  Object.fromEntries(DATA_TYPES.map((type) => [type, { type: String, enum: ACTIONS, default: DEFAULT_RULES[type] }])),
  { _id: false }
);

const policySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    rules: { type: rulesSchema, required: true, default: () => ({}) }
  },
  { timestamps: true }
);

export const Policy = mongoose.model("Policy", policySchema);
