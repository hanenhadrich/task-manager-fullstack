
const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({

    // Titre obligatoire
    title: {
        type: String,
        required: [true, "Task title is required"],
        trim: true,
        minlength: [3, "Title must contain at least 3 characters"],
        maxlength: [100, "Title cannot exceed 100 characters"]
    },

    // Description facultative
    description: {
        type: String,
        trim: true,
        default: "",
        maxlength: [500, "Description cannot exceed 500 characters"]
    },

    // Statut de la tâche
    completed: {
        type: Boolean,
        default: false
    },

    // Date de création
    createdAt: {
        type: Date,
        default: Date.now
    }

});

// Création du modèle Task
const Task = mongoose.model("Task", taskSchema);

module.exports = Task;
