import {
  createPost,
  insertPostImages,
  getCommunityForMember,
  getCommunityBySlug,
  getCommunityPosts,
  getPostImageKeys,
  createImageCleanupJobs,
  deletePost,
  getPendingImageCleanupJobs,
  removeImageCleanupJob,
  recordImageCleanupFailure,
  togglePostVote,
  getPostById,
} from "../repository/postRepo.js";

import { getHomeFeed } from "../repository/commentRepo.js";

import con from "../config/db.js";

import { uploadImage, deleteImage } from "./imageStorage/index.js";

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function createPostService(userId, slug, postData, files) {
  const uploadedImages = [];
  let client;

  try {
    const community = await getCommunityForMember(slug, userId);

    if (!community) {
      throw createError("Community not found", 404);
    }

    if (!community.is_member) {
      throw createError("You must join this community to create a post", 403);
    }

    const communityId = community.id;
    // 2. Upload images to R2
    const uploadResults = await Promise.allSettled(
      files.map((file) => uploadImage(file.buffer, file.mimetype)),
    );

    for (const result of uploadResults) {
      if (result.status === "fulfilled") {
        uploadedImages.push(result.value);
      }
    }

    const failedUpload = uploadResults.some(
      (result) => result.status === "rejected",
    );

    if (failedUpload) {
      throw createError("One or more image uploads failed", 502);
    }

    // 3. Begin PostgreSQL transaction
    client = await con.connect();

    await client.query("BEGIN");

    // 4. Insert post
    const post = await createPost(client, {
      userId,
      communityId,
      title: postData.title,
      content: postData.content,
    });

    // 5. Insert image metadata
    await insertPostImages(client, post.id, uploadedImages);

    // 6. Commit
    await client.query("COMMIT");

    return {
      ...post,
      images: uploadedImages,
    };
  } catch (error) {
    // Roll back database transaction if a client was acquired
    if (client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
      }
    }

    // Clean up uploaded objects from R2
    const cleanupResults = await Promise.allSettled(
      uploadedImages.map((image) => deleteImage(image.key)),
    );

    cleanupResults.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error(
          "Failed to clean up R2 object:",
          uploadedImages[index].key,
          result.reason,
        );
      }
    });

    throw error;
  } finally {
    if (client) {
      client.release();
    }
  }
}

function decodeCursor(cursor) {
  if (!cursor) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(cursor, "base64url").toString("utf8"),
    );

    if (
      typeof decoded.id !== "string" ||
      !/^[1-9]\d*$/.test(decoded.id) ||
      typeof decoded.createdAt !== "string" ||
      Number.isNaN(Date.parse(decoded.createdAt))
    ) {
      throw new Error();
    }

    return {
      id: decoded.id,
      createdAt: decoded.createdAt,
    };
  } catch {
    throw createError("Invalid pagination cursor", 400);
  }
}

async function getCommunityPostsService(slug, requestedLimit, cursorToken) {
  const limit = requestedLimit === undefined ? 20 : Number(requestedLimit);

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createError("Limit must be between 1 and 50", 400);
  }

  const community = await getCommunityBySlug(slug);

  if (!community) {
    throw createError("Community not found", 404);
  }

  const cursor = decodeCursor(cursorToken);

  const rows = await getCommunityPosts(community.id, limit, cursor);

  const hasMore = rows.length > limit;
  const posts = rows.slice(0, limit);

  let nextCursor = null;

  if (hasMore) {
    const lastPost = posts[posts.length - 1];

    nextCursor = Buffer.from(
      JSON.stringify({
        id: String(lastPost.id),
        createdAt: new Date(lastPost.created_at).toISOString(),
      }),
    ).toString("base64url");
  }

  return {
    posts,
    nextCursor,
  };
}

async function processImageCleanupJobs() {
  const jobs = await getPendingImageCleanupJobs();

  for (const job of jobs) {
    try {
      await deleteImage(job.storage_key);

      await removeImageCleanupJob(job.id);
    } catch (error) {
      try {
        await recordImageCleanupFailure(job.id, error);
      } catch (dbError) {
        console.error(
          `Failed to record cleanup failure for job ${job.id}:`,
          dbError,
        );
      }

      console.error(
        `Image cleanup failed for ${job.storage_key}:`,
        error.message,
      );
    }
  }
}

async function deletePostService(postId, userId) {
  const client = await con.connect();

  try {
    await client.query("BEGIN");

    // 1. Get image storage keys before deleting the post
    const storageKeys = await getPostImageKeys(client, postId);

    // 2. Create persistent cleanup jobs
    await createImageCleanupJobs(client, postId, storageKeys);

    // 3. Delete the post
    const deletedPost = await deletePost(client, postId, userId);

    if (!deletedPost) {
      throw createError("Post not found or you are not the author", 404);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }

  // 4. Attempt image cleanup after releasing the DB connection
  try {
    await processImageCleanupJobs();
  } catch (error) {
    console.error("Image cleanup processor failed:", error);
  }

  return { message: "Post deleted successfully" };
}

async function togglePostVoteService(userId, postId, voteValue) {
  if (!["1", "-1"].includes(String(voteValue))) {
    throw createError("Invalid vote value", 400);
  }

  const post = await getPostById(postId);

  if (!post) {
    throw createError("Post not found", 404);
  }

  return await togglePostVote(userId, postId, Number(voteValue));
}

async function getHomeFeedService(userId, requestedLimit, cursorToken) {
  const limit = Number(requestedLimit ?? 20);

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createError("Invalid limit", 400);
  }

  const cursor = cursorToken ? decodeCursor(cursorToken) : null;

  const posts = await getHomeFeed(userId, limit, cursor);

  const hasMore = posts.length > limit;
  const results = posts.slice(0, limit);

  const lastPost = results[results.length - 1];

  const nextCursor = hasMore
    ? Buffer.from(
        JSON.stringify({
          createdAt: lastPost.created_at,
          id: lastPost.id,
        }),
      ).toString("base64url")
    : null;

  return {
    posts: results,
    pagination: {
      hasMore,
      nextCursor,
    },
  };
}

export {
  createPostService,
  getCommunityPostsService,
  deletePostService,
  processImageCleanupJobs,
  togglePostVoteService,
  getHomeFeedService,
};
