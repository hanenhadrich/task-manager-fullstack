
const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/Task");

const router = express.Router();

// CREATE TASK
router.post("/", async (req, res) => {
    try {
        const task = await Task.create(req.body);

        res.status(201).json({
            message: "Task created successfully",
            task
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// CALENDAR - MUST BE BEFORE /:id
router.get("/calendar", async (req, res) => {
    try {
        const { month } = req.query;

        if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
            return res.status(400).json({
                message: "Invalid month. Use YYYY-MM format."
            });
        }

        const [year, monthNumber] = month.split("-").map(Number);

        const startDate = new Date(
            Date.UTC(year, monthNumber - 1, 1)
        );

        const endDate = new Date(
            Date.UTC(year, monthNumber, 1)
        );

        const tasks = await Task.find({
            dueDate: {
                $gte: startDate,
                $lt: endDate
            }
        }).sort({ dueDate: 1 });

        res.status(200).json({
            month,
            totalTasks: tasks.length,
            tasks
        });
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// GET ALL TASKS + SEARCH + FILTERS + PAGINATION
router.get("/", async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(
            100,
            Math.max(1, Number(req.query.limit) || 10)
        );

        const { completed, search, priority, category } = req.query;

        const filter = {};

        if (completed === "true") {
            filter.completed = true;
        } else if (completed === "false") {
            filter.completed = false;
        }

        if (search) {
            filter.title = {
                $regex: search,
                $options: "i"
            };
        }

        if (priority) {
            filter.priority = priority;
        }

        if (category) {
            filter.category = category;
        }

        const totalTasks = await Task.countDocuments(filter);

        const tasks = await Task.find(filter)
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit);

        res.status(200).json({
            tasks,
            currentPage: page,
            totalPages: Math.ceil(totalTasks / limit),
            totalTasks,
            limit
        });
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// GET ONE TASK
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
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

// UPDATE TASK
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        }

        const allowedFields = [
            "title",
            "description",
            "completed",
            "priority",
            "category",
            "dueDate"
        ];

        const updates = {};

        allowedFields.forEach((field) => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        const task = await Task.findByIdAndUpdate(
            id,
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!task) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.status(200).json({
            message: "Task updated successfully",
            task
        });
    } catch (error) {
        res.status(400).json({
            message: error.message
        });
    }
});

// DELETE TASK
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        }

        const task = await Task.findByIdAndDelete(id);

        if (!task) {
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

module.exports = router;
