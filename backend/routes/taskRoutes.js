
const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/Task");

const router = express.Router();

// ------------------------------
// CREATE TASK
// ------------------------------

router.post("/", async (req, res, next) => {
    try {
        const task = await Task.create(req.body);

        res.status(201).json({
            success: true,
            message: "Task created successfully",
            task
        });
    } catch (error) {
        next(error);
    }
});

// ------------------------------
// CALENDAR
// IMPORTANT: Keep this route before /:id
// ------------------------------

router.get("/calendar", async (req, res, next) => {
    try {
        const { month } = req.query;

        if (!month || !/^\d{4}-\d{2}$/.test(month)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid month (YYYY-MM)"
            });
        }

        const [year, monthNumber] = month.split("-").map(Number);

        if (monthNumber < 1 || monthNumber > 12) {
            return res.status(400).json({
                success: false,
                message: "Invalid month"
            });
        }

        const startDate = new Date(Date.UTC(year, monthNumber - 1, 1));
        const endDate = new Date(Date.UTC(year, monthNumber, 1));

        const tasks = await Task.find({
            dueDate: {
                $gte: startDate,
                $lt: endDate
            }
        }).sort({ dueDate: 1, createdAt: -1 });

        res.status(200).json({
            success: true,
            month,
            totalTasks: tasks.length,
            tasks
        });
    } catch (error) {
        next(error);
    }
});

// ------------------------------
// GET TASKS WITH GLOBAL SORTING
// ------------------------------

router.get("/", async (req, res, next) => {
    try {
        let {
            page = 1,
            limit = 5,
            search,
            status,
            completed,
            priority,
            category,
            sort = "newest"
        } = req.query;

        page = Math.max(1, parseInt(page, 10) || 1);
        limit = Math.min(100, Math.max(1, parseInt(limit, 10) || 5));

        const filter = {};

        // Search by title
        if (search && search.trim()) {
            filter.title = {
                $regex: search.trim(),
                $options: "i"
            };
        }

        // Status filter
        if (status === "completed" || completed === "true") {
            filter.completed = true;
        } else if (status === "pending" || completed === "false") {
            filter.completed = false;
        }

        // Priority filter
        if (priority && priority !== "all") {
            filter.priority = priority;
        }

        // Category filter
        if (category && category !== "all") {
            filter.category = category;
        }

        // Global sorting
        const sortOptions = {
            newest: { createdAt: -1 },
            oldest: { createdAt: 1 },
            dueDate: { dueDate: 1, createdAt: -1 },
            priority: {
                priorityRank: 1,
                createdAt: -1
            },
            alphabetical: { title: 1 }
        };

        if (!sortOptions[sort]) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option"
            });
        }

        let tasks;
        let totalTasks;

        totalTasks = await Task.countDocuments(filter);

        if (sort === "priority") {
            // Sort High, Medium, Low globally in MongoDB
            tasks = await Task.aggregate([
                { $match: filter },
                {
                    $addFields: {
                        priorityRank: {
                            $switch: {
                                branches: [
                                    {
                                        case: { $eq: ["$priority", "High"] },
                                        then: 1
                                    },
                                    {
                                        case: { $eq: ["$priority", "Medium"] },
                                        then: 2
                                    },
                                    {
                                        case: { $eq: ["$priority", "Low"] },
                                        then: 3
                                    }
                                ],
                                default: 4
                            }
                        }
                    }
                },
                { $sort: { priorityRank: 1, createdAt: -1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                { $project: { priorityRank: 0 } }
            ]);
        } else {
            tasks = await Task.find(filter)
                .sort(sortOptions[sort])
                .skip((page - 1) * limit)
                .limit(limit);
        }

        res.status(200).json({
            success: true,
            tasks,
            currentPage: page,
            totalPages: Math.ceil(totalTasks / limit) || 1,
            totalTasks,
            limit,
            sort
        });
    } catch (error) {
        next(error);
    }
});

// ------------------------------
// GET ONE TASK
// ------------------------------

router.get("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const task = await Task.findById(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        res.status(200).json({
            success: true,
            task
        });
    } catch (error) {
        next(error);
    }
});

// ------------------------------
// UPDATE TASK
// ------------------------------

router.put("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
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
            if (Object.prototype.hasOwnProperty.call(req.body, field)) {
                updates[field] = req.body[field];
            }
        });

        const task = await Task.findByIdAndUpdate(
            req.params.id,
            updates,
            {
                new: true,
                runValidators: true
            }
        );

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Task updated successfully",
            task
        });
    } catch (error) {
        next(error);
    }
});

// ------------------------------
// DELETE TASK
// ------------------------------

router.delete("/:id", async (req, res, next) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const task = await Task.findByIdAndDelete(req.params.id);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Task deleted successfully"
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
