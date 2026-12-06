import {
  createPostService,
  getCommunityPostsService,
  deletePostService,
  togglePostVoteService,
  getHomeFeedService,
} from "../service/postService.js";

async function createPostController(req, res) {
  try {
    const { slug } = req.params;
    const userId = req.user.userId;
    const { title, content } = req.body || {};
    const files = req.files || [];

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Post title is required",
      });
    }

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Post content is required",
      });
    }

    const post = await createPostService(
      userId,
      slug,
      { title: title.trim(), content: content.trim() },
      files,
    );

    return res.status(201).json({
      message: "Post created successfully",
      post,
    });
  } catch (error) {
    console.error("Create post error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function getCommunityPostsController(req, res) {
  try {
    const { slug } = req.params;
    const { limit, cursor } = req.query;

    const result = await getCommunityPostsService(slug, limit, cursor);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get community posts error:", error);

    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function deletePostController(req, res) {
  try {
    const { postId } = req.params;
    const userId = req.user.userId;

    if (!/^[1-9]\d*$/.test(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const result = await deletePostService(postId, userId);

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function togglePostVoteController(req, res) {
  try {
    const { postId } = req.params;
    const { voteValue } = req.body || {};
    const userId = req.user.userId;

    if (!/^[1-9]\d*$/.test(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const result = await togglePostVoteService(userId, postId, voteValue);

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function getHomeFeedController(req, res) {
  try {
    const userId = req.user?.userId ?? null;
    console.log("Feed user ID:", userId);
    const { limit, cursor } = req.query;

    const result = await getHomeFeedService(userId, limit, cursor);

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

export {
  createPostController,
  getCommunityPostsController,
  deletePostController,
  togglePostVoteController,
  getHomeFeedController,
};
