import mongoose from "mongoose";

const riderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    vehicleNo: { type: String, default: "", trim: true },
    active: { type: Boolean, default: true },
    zones: { type: [String], default: [] },
  },
  { timestamps: true },
);

const riderModel = mongoose.models.rider || mongoose.model("rider", riderSchema);

export default riderModel;
