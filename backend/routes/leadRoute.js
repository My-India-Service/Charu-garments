import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { adminLeads, syncLead } from "../controllers/leadController.js";

const leadRouter = express.Router();

leadRouter.post("/sync", syncLead);
leadRouter.get("/admin", adminAuth, adminLeads);

export default leadRouter;
