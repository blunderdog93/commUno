import {
  createComment,
  getCommentByIdAndPostId,
  getPostComments,
  deleteComment,
} from "../repository/commentRepo.js";

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function createCommentService(postId, userId, parentCommentId, content) {
  const trimmedContent = content?.trim();

  if (!trimmedContent) {
    throw createError("Comment content is required", 400);
  }

  if (trimmedContent.length > 2000) {
    throw createError("Comment cannot exceed 2000 characters", 400);
  }

  if (parentCommentId !== null && parentCommentId !== undefined) {
    const parentComment = await getCommentByIdAndPostId(
      parentCommentId,
      postId,
    );

    if (!parentComment) {
      throw createError("Parent comment not found for this post", 404);
    }
  }

  return createComment(postId, userId, parentCommentId ?? null, trimmedContent);
}

function buildCommentTree(comments) {
  const commentMap = new Map();
  const roots = [];

  // Create a node for every comment
  for (const comment of comments) {
    commentMap.set(String(comment.id), {
      ...comment,
      replies: [],
    });
  }

  // Connect each comment to its parent
  for (const comment of comments) {
    const node = commentMap.get(String(comment.id));

    if (comment.parent_comment_id === null) {
      roots.push(node);
    } else {
      const parent = commentMap.get(String(comment.parent_comment_id));

      if (parent) {
        parent.replies.push(node);
      }
    }
  }

  return roots;
}

async function getPostCommentsService(postId) {
  const comments = await getPostComments(postId);
  return buildCommentTree(comments);
}

async function deleteCommentService(commentId, userId) {
  const deletedComment = await deleteComment(commentId, userId);

  if (!deletedComment) {
    throw createError("Comment not found or you are not the author", 404);
  }

  return {
    message: "Comment deleted successfully",
  };
}

export { createCommentService, getPostCommentsService, deleteCommentService };
