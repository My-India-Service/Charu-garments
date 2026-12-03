import mongoose from "mongoose";

const leadDigestSchema = new mongoose.Schema({
  day: { type: String, required: true, unique: true },
  sentAt: { type: Date, default: Date.now },
});

const leadDigestModel =
  mongoose.models.leadDigest || mongoose.model("leadDigest", leadDigestSchema);

export default leadDigestModel;
