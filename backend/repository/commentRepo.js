import con from "../config/db.js";

async function createComment(postId, userId, parentCommentId, content) {
  const { rows } = await con.query(
    `INSERT INTO comments (
       post_id,
       user_id,
       parent_comment_id,
       content
     )
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [postId, userId, parentCommentId, content],
  );

  return rows[0];
}
async function getCommentByIdAndPostId(commentId, postId) {
  const { rows } = await con.query(
    `SELECT id
     FROM comments
     WHERE id = $1 AND post_id = $2`,
    [commentId, postId],
  );

  return rows[0] ?? null;
}

async function getPostComments(postId) {
  const { rows } = await con.query(
    `WITH RECURSIVE comment_tree AS (
       
       SELECT
         c.id,
         c.post_id,
         c.user_id,
         c.parent_comment_id,
         c.content,
         c.created_at,
         c.updated_at,
         0 AS depth
       FROM comments c
       WHERE c.post_id = $1
         AND c.parent_comment_id IS NULL

       UNION ALL

       
       SELECT
         c.id,
         c.post_id,
         c.user_id,
         c.parent_comment_id,
         c.content,
         c.created_at,
         c.updated_at,
         ct.depth + 1
       FROM comments c
       JOIN comment_tree ct
         ON c.parent_comment_id = ct.id
     )

     SELECT
       ct.id,
       ct.post_id,
       ct.parent_comment_id,
       ct.content,
       ct.created_at,
       ct.updated_at,
       ct.depth,
       json_build_object(
         'id', u.id,
         'username', u.username,
         'avatar_url', u.avatar_url
       ) AS author
     FROM comment_tree ct
     JOIN users u ON u.id = ct.user_id
     ORDER BY ct.created_at ASC, ct.id ASC`,
    [postId],
  );

  return rows;
}
async function deleteComment(commentId, userId) {
  const { rows } = await con.query(
    `DELETE FROM comments
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [commentId, userId],
  );

  return rows[0] ?? null;
}

async function getHomeFeed(userId, limit, cursor) {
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

       json_build_object(
         'id', c.id,
         'name', c.name,
         'slug', c.slug,
         'avatar_url', c.avatar_url
       ) AS community,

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
       ) AS net_score,

       (
         SELECT COUNT(*)::INT
         FROM comments co
         WHERE co.post_id = p.id
       ) AS comment_count

     FROM posts p
     JOIN users u ON u.id = p.user_id
     JOIN communities c ON c.id = p.community_id

     WHERE (
       EXISTS (
         SELECT 1
         FROM community_members cm
         WHERE cm.user_id = $1
           AND cm.community_id = p.community_id
       )
       OR NOT EXISTS (
         SELECT 1
         FROM community_members cm
         WHERE cm.user_id = $1
       )
     )
     AND (
       $2::timestamptz IS NULL
       OR (p.created_at, p.id) <
          ($2::timestamptz, $3::bigint)
     )

     ORDER BY p.created_at DESC, p.id DESC
     LIMIT $4`,
    [userId, cursor?.createdAt ?? null, cursor?.id ?? null, limit + 1],
  );

  return rows;
}

export {
  createComment,
  getCommentByIdAndPostId,
  getPostComments,
  deleteComment,
  getHomeFeed,
};
