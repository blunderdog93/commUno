import { Router } from "express";
import {
  createCommunityController,
  getCommunitiesController,
  getCommunityBySlugController,
  joinCommunityController,
  leaveCommunityController,
} from "../controller/communityController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = Router();

router.post("/", authMiddleware, createCommunityController);
router.get("/", getCommunitiesController);
router.get("/:slug", getCommunityBySlugController);
router.post("/:slug/join", authMiddleware, joinCommunityController);
router.delete("/:slug/leave", authMiddleware, leaveCommunityController);

export default router;
