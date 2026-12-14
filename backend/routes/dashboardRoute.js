import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { adminDashboard } from "../controllers/dashboardController.js";

const dashboardRouter = express.Router();

dashboardRouter.get("/", adminAuth, adminDashboard);

export default dashboardRouter;
