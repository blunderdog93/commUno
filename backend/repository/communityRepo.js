import con from "../config/db.js";

async function createCommunity(owner, name, slug, desc, pfp) {
  const client = await con.connect();

  try {
    await client.query("BEGIN");

    const { rows } = await client.query(
      "INSERT INTO communities (name, slug, description, created_by, avatar_url) VALUES ($1, $2, $3, $4, $5) RETURNING *",
      [name, slug, desc, owner, pfp],
    );
    const community = rows[0];

    await client.query(
      `INSERT INTO community_members
       (community_id, user_id, role)
       VALUES ($1, $2, $3)`,
      [community.id, owner, "owner"],
    );
    await client.query("COMMIT");

    return community;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function communityNameExists(name) {
  const { rows } = await con.query(
    "SELECT 1 FROM communities WHERE LOWER(name) = LOWER($1) LIMIT 1",
    [name],
  );

  return rows.length > 0;
}

async function getCommunities(limit, offset) {
  const { rows } = await con.query(
    `SELECT
        c.id,
        c.name,
        c.slug,
        c.description,
        c.avatar_url,
        c.created_at,
        COUNT(cm.user_id)::INT AS member_count
     FROM communities c
     LEFT JOIN community_members cm
        ON c.id = cm.community_id
     GROUP BY c.id
     ORDER BY c.created_at DESC, c.id DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset],
  );

  return rows;
}

async function getCommunityBySlug(slug) {
  const { rows } = await con.query(
    `SELECT
        c.id,
        c.name,
        c.slug,
        c.description,
        c.avatar_url,
        c.created_at,
        u.id AS creator_id,
        u.username AS creator_username,
        u.avatar_url AS creator_avatar,
        COUNT(cm.user_id)::INT AS member_count
     FROM communities c
     JOIN users u ON c.created_by = u.id
     LEFT JOIN community_members cm
        ON c.id = cm.community_id
     WHERE c.slug = $1
     GROUP BY c.id, u.id`,
    [slug],
  );

  return rows[0] ?? null;
}

async function joinCommunity(userId, slug) {
  const { rows } = await con.query(
    `INSERT INTO community_members (community_id, user_id) SELECT id, $2 FROM communities WHERE slug = $1 ON CONFLICT (community_id, user_id) DO NOTHING RETURNING *`,
    [slug, userId],
  );
  return rows[0] ?? null;
}
async function getCommunityMembership(slug, userId) {
  const { rows } = await con.query(
    `SELECT cm.*
     FROM community_members cm
     JOIN communities c ON c.id = cm.community_id
     WHERE c.slug = $1 AND cm.user_id = $2`,
    [slug, userId],
  );

  return rows[0] ?? null;
}

async function leaveCommunity(userId, slug) {
  const { rows } = await con.query(
    `DELETE FROM community_members cm
     USING communities c
     WHERE cm.community_id = c.id
       AND c.slug = $1
       AND cm.user_id = $2
       AND cm.role <> 'owner'
     RETURNING cm.*`,
    [slug, userId],
  );

  return rows[0] ?? null;
}

export {
  createCommunity,
  communityNameExists,
  getCommunities,
  getCommunityBySlug,
  joinCommunity,
  getCommunityMembership,
  leaveCommunity,
};
