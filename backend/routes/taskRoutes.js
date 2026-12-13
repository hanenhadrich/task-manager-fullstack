
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Task = require("../models/Task");

// Vérifier la validité d'un ID MongoDB
const isValidId = (id) => mongoose.isValidObjectId(id);


// ==========================================
// CREATE - Ajouter une tâche
// POST /api/tasks
// ==========================================

router.post("/", async (req, res) => {
    try {
        const newTask = new Task(req.body);
        const savedTask = await newTask.save();

        res.status(201).json({
            message: "Task created successfully",
            task: savedTask
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});


// ==========================================
// READ ALL - Liste, pagination, filtre, recherche
// GET /api/tasks?page=1&limit=10
// GET /api/tasks?completed=true
// GET /api/tasks?search=JavaScript
// ==========================================

router.get("/", async (req, res) => {
    try {
        let page = Number(req.query.page) || 1;
        let limit = Number(req.query.limit) || 10;

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1
        ) {
            return res.status(400).json({
                message: "Page and limit must be positive integers"
            });
        }

        // Maximum 100 tâches par page
        limit = Math.min(limit, 100);

        // Construire les filtres
        const filter = {};

        // Filtrer par statut
        if (req.query.completed !== undefined) {
            if (!["true", "false"].includes(req.query.completed)) {
                return res.status(400).json({
                    message: "Completed must be true or false"
                });
            }

            filter.completed = req.query.completed === "true";
        }

        // Rechercher par titre
        if (req.query.search) {
            filter.title = {
                $regex: req.query.search,
                $options: "i"
            };
        }

        const skip = (page - 1) * limit;

        const tasks = await Task.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const totalTasks = await Task.countDocuments(filter);
        const totalPages = Math.ceil(totalTasks / limit);

        res.status(200).json({
            tasks,
            currentPage: page,
            totalPages,
            totalTasks,
            limit
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// ==========================================
// READ ONE - Afficher une tâche par ID
// GET /api/tasks/:id
// ==========================================

router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        }

        const task = await Task.findById(id);

        if (!task) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.status(200).json(task);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// ==========================================
// UPDATE - Modifier une tâche
// PUT /api/tasks/:id
// ==========================================

router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        }

        const updatedTask = await Task.findByIdAndUpdate(
            id,
            req.body,
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedTask) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.status(200).json({
            message: "Task updated successfully",
            task: updatedTask
        });

    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});


// ==========================================
// DELETE - Supprimer une tâche
// DELETE /api/tasks/:id
// ==========================================

router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        }

        const deletedTask = await Task.findByIdAndDelete(id);

        if (!deletedTask) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.status(200).json({
            message: "Task deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});


// Exporter les routes
module.exports = router;
