import app from "./src/app.js";
import connectDB from "./config/connectDB.js";
import { processImageCleanupJobs } from "./service/postService.js";

async function startServer() {
  try {
    const db = await connectDB();
    app.listen(3000, () => {
      console.log("The sever is running");
    });
  } catch (error) {
    console.log("Failed to start server ", error);
    process.exit(1);
  }
}

startServer();
processImageCleanupJobs().catch((error) => {
  console.error("Initial image cleanup failed:", error);
});
let isCleanupRunning = false;

setInterval(async () => {
  if (isCleanupRunning) return;

  isCleanupRunning = true;

  try {
    await processImageCleanupJobs();
  } catch (error) {
    console.error("Image cleanup processor failed:", error);
  } finally {
    isCleanupRunning = false;
  }
}, 60 * 1000);
