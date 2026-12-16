const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
});

app.use(cors({
    origin(origin, callback) {
        // Requests without Origin (health checks, curl, server-to-server) are allowed.
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false
}));
app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));

// Lightweight in-memory limiter for authentication endpoints.
// For multi-instance production deployments, replace with a shared store.
const authAttempts = new Map();
app.use("/api/auth", (req, res, next) => {
    if (!["POST"].includes(req.method)) return next();
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const windowMs = 15 * 60 * 1000;
    const maxAttempts = 30;
    const current = authAttempts.get(key);
    if (!current || now - current.startedAt > windowMs) {
        authAttempts.set(key, { startedAt: now, count: 1 });
        return next();
    }
    current.count += 1;
    if (current.count > maxAttempts) {
        return res.status(429).json({
            success: false,
            message: "Too many requests. Please try again later."
        });
    }
    next();
});

const { notFound, errorHandler } = require("./middleware/errorMiddleware");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "TaskFlow API is running",
        environment: process.env.NODE_ENV || "development"
    });
});
app.get("/health", (req, res) => {
    res.status(mongoose.connection.readyState === 1 ? 200 : 503).json({
        success: mongoose.connection.readyState === 1,
        database: mongoose.connection.readyState === 1 ? "connected" : "disconnected"
    });
});

app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);
app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

async function start() {
    if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error("JWT_SECRET is required and must contain at least 32 characters.");
    }
    if (process.env.NODE_ENV === "production" && allowedOrigins.length === 0) {
        throw new Error("CLIENT_URL must be configured in production.");
    }
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");
    const server = app.listen(PORT, () => console.log(`TaskFlow API listening on ${PORT}`));

    const shutdown = async (signal) => {
        console.log(`${signal} received. Shutting down...`);
        server.close(async () => {
            await mongoose.connection.close();
            process.exit(0);
        });
    };
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}

if (require.main === module) {
    start().catch((error) => {
        console.error("Unable to start TaskFlow:", error.message);
        process.exit(1);
    });
}

module.exports = { app, start };
