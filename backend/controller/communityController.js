import {
  getCommunitiesService,
  createCommunityService,
  getCommunityBySlugService,
  joinCommunityService,
  leaveCommunityService,
} from "../service/communityService.js";

async function createCommunityController(req, res) {
  try {
    const community = await createCommunityService(req.user.userId, req.body);

    return res.status(201).json({
      message: "Community created successfully",
      community,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }
    console.error("Create community error:", error);

    if (error.message === "Community name already exists") {
      return res.status(409).json({
        message: error.message,
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        message: "A community with these details already exists",
      });
    }

    if (error.message === "Invalid community data") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function getCommunitiesController(req, res) {
  try {
    const result = await getCommunitiesService(req.query);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get communities error:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
async function getCommunityBySlugController(req, res) {
  try {
    const community = await getCommunityBySlugService(req.params.slug);

    return res.status(200).json({ community });
  } catch (error) {
    console.error("Get community error:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

async function joinCommunityController(req, res) {
  try {
    const slug = req.params.slug;
    const userId = req.user.userId;
    const result = await joinCommunityService(slug, userId);

    return res.status(200).json({
      message: "Community joined",
      membership: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.statusCode ? error.message : "Internal Server Error",
    });
  }
}

async function leaveCommunityController(req, res) {
  try {
    const slug = req.params.slug;
    const userId = req.user.userId;

    const result = await leaveCommunityService(slug, userId);

    return res.status(200).json({
      message: "Community left successfully",
      membership: result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      message: error.statusCode ? error.message : "Internal Server Error",
    });
  }
}

export {
  createCommunityController,
  getCommunitiesController,
  getCommunityBySlugController,
  joinCommunityController,
  leaveCommunityController,
};
