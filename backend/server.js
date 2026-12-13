
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const app = express();

// Importer les middlewares
const {
    notFound,
    errorHandler
} = require("./middleware/errorMiddleware");

// Importer les routes
const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");

// Middlewares principaux
app.use(cors());
app.use(express.json());

// Route principale
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to Task Manager API!"
    });
});

// Routes d'authentification
app.use("/api/auth", authRoutes);

// Routes des tâches
app.use("/api/tasks", taskRoutes);

// Gestion des routes inexistantes
app.use(notFound);

// Gestion centralisée des erreurs
app.use(errorHandler);

// Connexion MongoDB
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error(
            "MongoDB connection error:",
            error.message
        );
    });
