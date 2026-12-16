
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

app.disable("x-powered-by");

if (process.env.TRUST_PROXY === "true") {
    app.set("trust proxy", 1);
}

// Autoriser le frontend local et les domaines définis pour la production.
const allowedOrigins = [
    "http://127.0.0.1:5500",
    "http://localhost:5500",
    ...(process.env.CLIENT_URL || "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
];

if (process.env.CLIENT_URL) {
    console.log("Allowed frontend origins:", allowedOrigins);
}

// CORS : doit être configuré avant les routes.
app.use(cors({
    origin(origin, callback) {
        // Autoriser les requêtes sans Origin (curl, health checks).
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false
}));

// En-têtes de sécurité.
app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
});

app.use(express.json({ limit: "20kb" }));
app.use(express.urlencoded({ extended: false, limit: "20kb" }));

// Limitation des tentatives sur les routes d'authentification.
const authAttempts = new Map();
const authWindowMs = 15 * 60 * 1000;

const authCleanup = setInterval(() => {
    const now = Date.now();

    for (const [key, value] of authAttempts.entries()) {
        if (now - value.startedAt > authWindowMs) {
            authAttempts.delete(key);
        }
    }
}, authWindowMs);

authCleanup.unref();

app.use("/api/auth", (req, res, next) => {
    if (req.method !== "POST") return next();

    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const maxAttempts = 30;
    const current = authAttempts.get(key);

    if (!current || now - current.startedAt > authWindowMs) {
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

// Routes et gestion des erreurs.
const { notFound, errorHandler } = require("./middleware/errorMiddleware");
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");

// Vérification principale de l'API.
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "TaskFlow API is running",
        environment: process.env.NODE_ENV || "development"
    });
});

// Vérification de l'état de MongoDB.
app.get("/health", (req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;

    res.status(databaseConnected ? 200 : 503).json({
        success: databaseConnected,
        service: "TaskFlow API",
        database: databaseConnected ? "connected" : "disconnected",
        timestamp: new Date().toISOString()
    });
});

app.get("/api/health", (req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;

    res.status(databaseConnected ? 200 : 503).json({
        success: databaseConnected,
        service: "TaskFlow API",
        database: databaseConnected ? "connected" : "disconnected",
        timestamp: new Date().toISOString()
    });
});

// API endpoints.
app.use("/api/auth", authRoutes);
app.use("/api/tasks", taskRoutes);

// Gestion des routes inconnues et des erreurs.
app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 5000;

async function start() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required.");
    }

    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
        throw new Error("JWT_SECRET is required and must contain at least 32 characters.");
    }

    if (process.env.NODE_ENV === "production" && allowedOrigins.length <= 2) {
        throw new Error("CLIENT_URL must be configured in production.");
    }

    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected.");

    const server = app.listen(PORT, () => {
        console.log(`TaskFlow API listening on ${PORT}`);
    });

    const shutdown = async (signal) => {
        console.log(`${signal} received. Shutting down...`);

        server.close(async () => {
            clearInterval(authCleanup);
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
