import express from "express";
import morgan from "morgan";
import authRoutes from "../routes/authRoutes.js";
import userRoutes from "../routes/userRoutes.js";
import communityRoutes from "../routes/communityRoutes.js";
import postRoutes from "../routes/postRoutes.js";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json());
app.use(cors());
app.use(cookieParser());

app.use(morgan("dev"));
app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes);
app.use("/api/communities", communityRoutes);
app.use("/api", postRoutes);

export default app;
