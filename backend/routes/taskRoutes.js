
const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/Task");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Toutes les routes de tâches nécessitent une authentification
router.use(protect);

// ------------------------------
// VALIDATION HELPERS
// ------------------------------

const allowedFields = [
    "title",
    "description",
    "completed",
    "priority",
    "category",
    "dueDate"
];

const priorities = ["Low", "Medium", "High"];
const categories = ["Work", "Personal", "Study", "Other"];

const validateTaskInput = (body, isUpdate = false) => {
    const errors = [];
    const updates = {};

    if (
        !body ||
        typeof body !== "object" ||
        Array.isArray(body)
    ) {
        return {
            errors: ["Request body must be a valid object"],
            updates: {}
        };
    }

    const receivedFields = Object.keys(body);

    const unknownFields = receivedFields.filter(
        field => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
        errors.push(
            `Unknown field(s): ${unknownFields.join(", ")}`
        );
    }

    // TITLE
    if (
        !isUpdate ||
        Object.prototype.hasOwnProperty.call(body, "title")
    ) {
        if (typeof body.title !== "string") {
            errors.push("Title is required and must be text");
        } else {
            const title = body.title.trim();

            if (title.length < 3) {
                errors.push("Title must contain at least 3 characters");
            } else if (title.length > 100) {
                errors.push("Title cannot exceed 100 characters");
            } else {
                updates.title = title;
            }
        }
    }

    // DESCRIPTION
    if (Object.prototype.hasOwnProperty.call(body, "description")) {
        if (typeof body.description !== "string") {
            errors.push("Description must be text");
        } else if (body.description.length > 500) {
            errors.push("Description cannot exceed 500 characters");
        } else {
            updates.description = body.description.trim();
        }
    }

    // COMPLETED
    if (Object.prototype.hasOwnProperty.call(body, "completed")) {
        if (typeof body.completed !== "boolean") {
            errors.push("Completed must be true or false");
        } else {
            updates.completed = body.completed;
        }
    }

    // PRIORITY
    if (Object.prototype.hasOwnProperty.call(body, "priority")) {
        if (!priorities.includes(body.priority)) {
            errors.push("Priority must be Low, Medium or High");
        } else {
            updates.priority = body.priority;
        }
    }

    // CATEGORY
    if (Object.prototype.hasOwnProperty.call(body, "category")) {
        if (!categories.includes(body.category)) {
            errors.push(
                "Category must be Work, Personal, Study or Other"
            );
        } else {
            updates.category = body.category;
        }
    }

    // DUE DATE
    if (Object.prototype.hasOwnProperty.call(body, "dueDate")) {
        if (body.dueDate === null || body.dueDate === "") {
            updates.dueDate = null;
        } else {
            const date = new Date(body.dueDate);

            if (
                typeof body.dueDate !== "string" ||
                Number.isNaN(date.getTime())
            ) {
                errors.push("Please provide a valid due date");
            } else {
                updates.dueDate = date;
            }
        }
    }

    return { errors, updates };
};

// ------------------------------
// CREATE TASK
// ------------------------------

router.post("/", async (req, res, next) => {
    try {
        const { errors, updates } = validateTaskInput(req.body);

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Task validation failed",
                errors
            });
        }

        const task = await Task.create({
            ...updates,
            user: req.userId
        });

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

        const startDate = new Date(
            Date.UTC(year, monthNumber - 1, 1)
        );

        const endDate = new Date(
            Date.UTC(year, monthNumber, 1)
        );

        const tasks = await Task.find({
            user: req.userId,
            dueDate: {
                $gte: startDate,
                $lt: endDate
            }
        }).sort({
            dueDate: 1,
            createdAt: -1
        });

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
// GET TASKS WITH FILTERS, SEARCH,
// PAGINATION AND SORTING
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

        limit = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 5)
        );

        // Only the connected user's tasks
        const filter = {
            user: req.userId
        };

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
        } else if (
            status === "pending" ||
            completed === "false"
        ) {
            filter.completed = false;
        }

        // Priority filter
        if (priority && priority !== "all") {
            if (!priorities.includes(priority)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid priority filter"
                });
            }

            filter.priority = priority;
        }

        // Category filter
        if (category && category !== "all") {
            if (!categories.includes(category)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid category filter"
                });
            }

            filter.category = category;
        }

        // Sorting options
        const sortOptions = {
            newest: { createdAt: -1 },
            oldest: { createdAt: 1 },
            dueDate: { dueDate: 1, createdAt: -1 },
            alphabetical: { title: 1 }
        };

        const validSorts = [
            ...Object.keys(sortOptions),
            "priority",
            "dueDateNearest",
            "dueDateFarthest"
        ];

        if (!validSorts.includes(sort)) {
            return res.status(400).json({
                success: false,
                message: "Invalid sort option"
            });
        }

        const totalTasks = await Task.countDocuments(filter);

        // Convert user ID for MongoDB aggregation
        const aggregateFilter = {
            ...filter,
            user: new mongoose.Types.ObjectId(
                String(req.userId)
            )
        };

        const skip = (page - 1) * limit;

        let tasks;

        // ------------------------------
        // PRIORITY SORTING
        // High -> Medium -> Low
        // ------------------------------

        if (sort === "priority") {
            tasks = await Task.aggregate([
                {
                    $match: aggregateFilter
                },
                {
                    $addFields: {
                        priorityRank: {
                            $switch: {
                                branches: [
                                    {
                                        case: {
                                            $eq: ["$priority", "High"]
                                        },
                                        then: 1
                                    },
                                    {
                                        case: {
                                            $eq: ["$priority", "Medium"]
                                        },
                                        then: 2
                                    },
                                    {
                                        case: {
                                            $eq: ["$priority", "Low"]
                                        },
                                        then: 3
                                    }
                                ],
                                default: 4
                            }
                        }
                    }
                },
                {
                    $sort: {
                        priorityRank: 1,
                        createdAt: -1
                    }
                },
                {
                    $skip: skip
                },
                {
                    $limit: limit
                },
                {
                    $project: {
                        priorityRank: 0
                    }
                }
            ]);
        }

        // ------------------------------
        // DUE DATE SORTING
        // Nearest first / Farthest first
        // Tasks without due date stay last
        // ------------------------------

        else if (
            sort === "dueDateNearest" ||
            sort === "dueDateFarthest"
        ) {
            const dueDateDirection =
                sort === "dueDateNearest" ? 1 : -1;

            tasks = await Task.aggregate([
                {
                    $match: aggregateFilter
                },
                {
                    $addFields: {
                        dueDateMissing: {
                            $cond: [
                                {
                                    $eq: [
                                        { $ifNull: ["$dueDate", null] },
                                        null
                                    ]
                                },
                                1,
                                0
                            ]
                        }
                    }
                },
                {
                    $sort: {
                        dueDateMissing: 1,
                        dueDate: dueDateDirection,
                        createdAt: -1
                    }
                },
                {
                    $skip: skip
                },
                {
                    $limit: limit
                },
                {
                    $project: {
                        dueDateMissing: 0
                    }
                }
            ]);
        }

        // ------------------------------
        // OTHER SORTING OPTIONS
        // ------------------------------

        else {
            tasks = await Task.find(filter)
                .sort(sortOptions[sort])
                .skip(skip)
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

        const task = await Task.findOne({
            _id: req.params.id,
            user: req.userId
        });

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

        const { errors, updates } = validateTaskInput(
            req.body,
            true
        );

        if (errors.length > 0) {
            return res.status(400).json({
                success: false,
                message: "Task validation failed",
                errors
            });
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided for update"
            });
        }

        const task = await Task.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.userId
            },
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

        const task = await Task.findOneAndDelete({
            _id: req.params.id,
            user: req.userId
        });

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
