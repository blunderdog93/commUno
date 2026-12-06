import {
  createCommunity,
  communityNameExists,
  getCommunities,
  getCommunityBySlug,
  joinCommunity,
  leaveCommunity,
  getCommunityMembership,
} from "../repository/communityRepo.js";

function createSlug(name) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 50) {
    const error = new Error("Invalid community name");
    error.statusCode = 400;
    throw error;
  }
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function createCommunityService(userId, communityData) {
  const { name, description, avatar_url } = communityData;
  if (
    description !== undefined &&
    description !== null &&
    (typeof description !== "string" || description.length > 500)
  ) {
    const error = new Error("Description must not exceed 500 characters");
    error.statusCode = 400;
    throw error;
  }
  if (await communityNameExists(name)) {
    throw new Error("Community name already exists");
  }

  const slug = createSlug(name);

  return await createCommunity(userId, name, slug, description, avatar_url);
}

async function getCommunitiesService(query) {
  const limit = Number(query.limit ?? 20);
  const offset = Number(query.offset ?? 0);

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !Number.isInteger(offset) ||
    offset < 0
  ) {
    const error = new Error("Invalid pagination parameters");
    error.statusCode = 400;
    throw error;
  }

  const communities = await getCommunities(limit, offset);

  return {
    communities,
    pagination: {
      limit,
      offset,
    },
  };
}

async function getCommunityBySlugService(slug) {
  if (typeof slug !== "string" || !slug.trim()) {
    const error = new Error("Invalid community slug");
    error.statusCode = 400;
    throw error;
  }

  const community = await getCommunityBySlug(slug);

  if (!community) {
    const error = new Error("Community not found");
    error.statusCode = 404;
    throw error;
  }

  return community;
}

async function joinCommunityService(slug, userId) {
  if (typeof slug !== "string" || !slug.trim()) {
    const error = new Error("Invalid community slug");
    error.statusCode = 400;
    throw error;
  }

  const community = await getCommunityBySlug(slug);

  if (!community) {
    const error = new Error("Community not found");
    error.statusCode = 404;
    throw error;
  }

  const membership = await joinCommunity(userId, slug);

  if (!membership) {
    const error = new Error("Already a member of this community");
    error.statusCode = 409;
    throw error;
  }

  return membership;
}

async function leaveCommunityService(slug, userId) {
  if (typeof slug !== "string" || !slug.trim()) {
    const error = new Error("Invalid community slug");
    error.statusCode = 400;
    throw error;
  }

  const community = await getCommunityBySlug(slug);

  if (!community) {
    const error = new Error("Community not found");
    error.statusCode = 404;
    throw error;
  }

  const membership = await getCommunityMembership(slug, userId);

  if (!membership) {
    const error = new Error("You are not a member");
    error.statusCode = 409;
    throw error;
  }

  if (membership.role === "owner") {
    const error = new Error("Community owner cannot leave");
    error.statusCode = 403;
    throw error;
  }

  const result = await leaveCommunity(userId, slug);

  if (!result) {
    const error = new Error("Membership no longer exists");
    error.statusCode = 409;
    throw error;
  }

  return result;
}

// async function createPostService(params) {}
export {
  createCommunityService,
  getCommunitiesService,
  getCommunityBySlugService,
  joinCommunityService,
  leaveCommunityService,
};
