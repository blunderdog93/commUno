import con from "../config/db.js";

async function createPost(client, postData) {
  const { userId, communityId, title, content } = postData;

  const { rows } = await client.query(
    `INSERT INTO posts
      (user_id, community_id, title, content)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [userId, communityId, title, content],
  );

  return rows[0];
}

async function insertPostImages(client, postId, images) {
  if (images.length === 0) return [];

  const values = [];
  const placeholders = [];

  images.forEach((image, index) => {
    const offset = index * 4;

    placeholders.push(
      `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`,
    );

    values.push(postId, image.key, image.url, index + 1);
  });

  const { rows } = await client.query(
    `INSERT INTO post_images
      (post_id, storage_key, image_url, display_order)
     VALUES ${placeholders.join(", ")}
     RETURNING *`,
    values,
  );

  return rows;
}

async function getCommunityForMember(slug, userId) {
  const { rows } = await con.query(
    `SELECT
       c.id,
       EXISTS (
         SELECT 1
         FROM community_members cm
         WHERE cm.community_id = c.id
           AND cm.user_id = $2
       ) AS is_member
     FROM communities c
     WHERE c.slug = $1`,
    [slug, userId],
  );

  return rows[0] ?? null;
}

async function getCommunityBySlug(slug) {
  const { rows } = await con.query(
    `SELECT id
     FROM communities
     WHERE slug = $1`,
    [slug],
  );

  return rows[0] ?? null;
}

async function getCommunityPosts(communityId, limit, cursor) {
  const { rows } = await con.query(
    `SELECT
       p.id,
       p.title,
       p.content,
       p.created_at,
       p.updated_at,

       json_build_object(
         'id', u.id,
         'username', u.username,
         'avatar_url', u.avatar_url
       ) AS author,

       COALESCE(
         (
           SELECT json_agg(
             json_build_object(
               'image_url', pi.image_url,
               'display_order', pi.display_order
             )
             ORDER BY pi.display_order
           )
           FROM post_images pi
           WHERE pi.post_id = p.id
         ),
         '[]'::json
       ) AS images,

       (
          SELECT COUNT(*)::INT
          FROM post_votes pv
          WHERE pv.post_id = p.id
            AND pv.vote_value = 1
        ) AS upvotes,

        (
          SELECT COUNT(*)::INT
          FROM post_votes pv
          WHERE pv.post_id = p.id
            AND pv.vote_value = -1
        ) AS downvotes,

        (
          SELECT COALESCE(SUM(pv.vote_value), 0)::INT
          FROM post_votes pv
          WHERE pv.post_id = p.id
        ) AS net_score

     FROM posts p
     JOIN users u ON u.id = p.user_id

     WHERE p.community_id = $1
       AND (
         $2::timestamptz IS NULL
         OR (p.created_at, p.id) <
            ($2::timestamptz, $3::bigint)
       )

     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $4`,
    [communityId, cursor?.createdAt ?? null, cursor?.id ?? null, limit + 1],
  );

  return rows;
}

async function getPostImageKeys(client, postId) {
  const { rows } = await client.query(
    `SELECT storage_key
     FROM post_images
     WHERE post_id = $1`,
    [postId],
  );

  return rows.map((row) => row.storage_key);
}

async function createImageCleanupJobs(client, postId, storageKeys) {
  if (storageKeys.length === 0) return;

  const values = [];
  const placeholders = [];

  storageKeys.forEach((key, index) => {
    const offset = index * 2;

    placeholders.push(`($${offset + 1}, $${offset + 2})`);

    values.push(postId, key);
  });

  await client.query(
    `INSERT INTO post_image_cleanup_jobs
      (post_id, storage_key)
     VALUES ${placeholders.join(", ")}
     ON CONFLICT (storage_key) DO NOTHING`,
    values,
  );
}

async function deletePost(client, postId, userId) {
  const { rows } = await client.query(
    `DELETE FROM posts
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [postId, userId],
  );

  return rows[0] ?? null;
}
async function getPendingImageCleanupJobs() {
  const { rows } = await con.query(
    `SELECT id, storage_key
     FROM post_image_cleanup_jobs
     ORDER BY id ASC
     LIMIT 20`,
  );

  return rows;
}
async function removeImageCleanupJob(jobId) {
  await con.query(
    `DELETE FROM post_image_cleanup_jobs
     WHERE id = $1`,
    [jobId],
  );
}
async function recordImageCleanupFailure(jobId, error) {
  await con.query(
    `UPDATE post_image_cleanup_jobs
     SET attempts = attempts + 1,
         last_error = $2
     WHERE id = $1`,
    [jobId, String(error.message).slice(0, 1000)],
  );
}

async function togglePostVote(userId, postId, voteValue) {
  const { rows } = await con.query(
    `WITH deleted AS (
       DELETE FROM post_votes
       WHERE user_id = $1
         AND post_id = $2
         AND vote_value = $3
       RETURNING user_id
     )
     INSERT INTO post_votes (user_id, post_id, vote_value)
     SELECT $1, $2, $3
     WHERE NOT EXISTS (SELECT 1 FROM deleted)
     ON CONFLICT (user_id, post_id)
     DO UPDATE SET
       vote_value = EXCLUDED.vote_value,
       updated_at = NOW()
     RETURNING *`,
    [userId, postId, voteValue],
  );

  return {
    action: rows[0] ? "upserted" : "removed",
    vote: rows[0] ?? null,
  };
}

async function getPostById(postId) {
  const { rows } = await con.query(
    `SELECT id
     FROM posts
     WHERE id = $1`,
    [postId],
  );

  return rows[0] ?? null;
}

export {
  createPost,
  insertPostImages,
  getCommunityForMember,
  getCommunityBySlug,
  getCommunityPosts,
  createImageCleanupJobs,
  deletePost,
  getPostImageKeys,
  getPendingImageCleanupJobs,
  removeImageCleanupJob,
  recordImageCleanupFailure,
  togglePostVote,
  getPostById,
};
