import mongoose from "mongoose";

const browseLeadSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true, unique: true },
    userId: { type: String, default: "" },
    name: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    loggedIn: { type: Boolean, default: false },
    kind: {
      type: String,
      enum: ["guest", "guest-cart", "cart"],
      default: "guest",
    },
    items: {
      type: [
        {
          productId: String,
          name: String,
          size: String,
          color: String,
          quantity: Number,
          lineTotal: Number,
        },
      ],
      default: [],
    },
    itemCount: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    lastSeenAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

browseLeadSchema.index({ lastSeenAt: -1 });
browseLeadSchema.index({ phone: 1 });

const browseLeadModel =
  mongoose.models.browseLead || mongoose.model("browseLead", browseLeadSchema);

export default browseLeadModel;
