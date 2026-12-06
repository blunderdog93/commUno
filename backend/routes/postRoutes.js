import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import optionalAuthMiddleware from "../middleware/optionalAuthMiddleware.js";
import {
  createPostController,
  getCommunityPostsController,
  deletePostController,
  togglePostVoteController,
  getHomeFeedController,
} from "../controller/postController.js";

import {
  createCommentController,
  getPostCommentsController,
  deleteCommentController,
} from "../controller/commentController.js";

const router = express.Router();

router.post(
  "/communities/:slug/posts",
  authMiddleware,
  upload.array("images", 5),
  createPostController,
);
router.get("/communities/:slug/posts", getCommunityPostsController);
router.delete("/posts/:postId", authMiddleware, deletePostController);
router.post("/posts/:postId/vote", authMiddleware, togglePostVoteController);
router.post("/posts/:postId/comments", authMiddleware, createCommentController);
router.get("/posts/:postId/comments", getPostCommentsController);
router.delete("/comments/:commentId", authMiddleware, deleteCommentController);
router.get("/feed", optionalAuthMiddleware, getHomeFeedController);

export default router;
