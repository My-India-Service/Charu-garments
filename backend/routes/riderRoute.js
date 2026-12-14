import express from "express";
import adminAuth from "../middleware/adminAuth.js";
import { deactivateRider, listRiders, saveRider } from "../controllers/riderController.js";

const riderRouter = express.Router();

riderRouter.post("/list", adminAuth, listRiders);
riderRouter.post("/save", adminAuth, saveRider);
riderRouter.post("/deactivate", adminAuth, deactivateRider);

export default riderRouter;
