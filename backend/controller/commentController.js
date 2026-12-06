import {
  createCommentService,
  getPostCommentsService,
  deleteCommentService,
} from "../service/commentService.js";

async function createCommentController(req, res) {
  try {
    const { postId } = req.params;
    const { content, parentCommentId } = req.body;
    const userId = req.user.userId;

    if (!/^[1-9]\d*$/.test(postId)) {
      return res.status(400).json({ message: "Invalid post ID" });
    }

    if (
      parentCommentId !== null &&
      parentCommentId !== undefined &&
      !/^[1-9]\d*$/.test(String(parentCommentId))
    ) {
      return res.status(400).json({ message: "Invalid parent comment ID" });
    }

    const comment = await createCommentService(
      postId,
      userId,
      parentCommentId ?? null,
      content,
    );

    return res.status(201).json(comment);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function getPostCommentsController(req, res) {
  try {
    const { postId } = req.params;

    if (!/^[1-9]\d*$/.test(postId)) {
      return res.status(400).json({
        message: "Invalid post ID",
      });
    }

    const comments = await getPostCommentsService(postId);

    return res.status(200).json(comments);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

async function deleteCommentController(req, res) {
  try {
    const { commentId } = req.params;
    const userId = req.user.userId;

    if (!/^[1-9]\d*$/.test(commentId)) {
      return res.status(400).json({
        message: "Invalid comment ID",
      });
    }

    const result = await deleteCommentService(commentId, userId);

    return res.status(200).json(result);
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.message || "Internal server error",
    });
  }
}

export {
  createCommentController,
  getPostCommentsController,
  deleteCommentController,
};
