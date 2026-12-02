const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.set("trust proxy", 1);

const DEFAULT_ALLOWED_ORIGINS = [
    "https://vikasvikas5380-debug.github.io"
];

const EXTRA_ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

const ALLOWED_ORIGINS = new Set([
    ...DEFAULT_ALLOWED_ORIGINS,
    ...EXTRA_ALLOWED_ORIGINS
]);

function isAllowedOrigin(origin) {
    if (!origin) {
        return true;
    }

    if (ALLOWED_ORIGINS.has(origin)) {
        return true;
    }

    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/i.test(origin);
}

app.use(cors({
    origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
            callback(null, true);
            return;
        }

        callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
}));

const feedbackJsonParser = express.json({ limit: "16kb" });

app.use((req, res, next) => {
    if (req.path === "/api/feedback") {
        next();
        return;
    }

    express.json({ limit: "1mb" })(req, res, next);
});

const MONGODB_URI =
    process.env.MONGODB_URI || "mongodb://localhost:27017";

const DATABASE_NAME =
    process.env.MONGODB_DATABASE || "genshin_build_planner";

const client = new MongoClient(MONGODB_URI);

let database;
let inventoryCollection;
let farmingScheduleCollection;
let feedbackCollection;

const WEEK_DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday"
];

const FEEDBACK_CATEGORIES = [
    "Feature Request",
    "Bug Report",
    "UI / Design Improvement",
    "Character Data Correction",
    "Material Calculation Issue",
    "General Suggestion"
];

const FEEDBACK_RATE_WINDOW_MS = 10 * 60 * 1000;
const FEEDBACK_RATE_MAX =
    Number(process.env.FEEDBACK_RATE_LIMIT_MAX) > 0
        ? Number(process.env.FEEDBACK_RATE_LIMIT_MAX)
        : 10;
const feedbackRateBuckets = new Map();

function normalizeMaterialName(name) {
    return String(name || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
}

function sanitizeText(value, { multiline = false } = {}) {
    let text = String(value ?? "");

    text = text.replace(/\r\n?/g, "\n");

    if (multiline) {
        text = text.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "");
    } else {
        text = text.replace(/[\u0000-\u001F\u007F]/g, " ");
    }

    text = text.replace(/[<>]/g, "");

    if (multiline) {
        text = text.replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n");
    } else {
        text = text.replace(/\s+/g, " ");
    }

    return text.trim();
}

function checkFeedbackRateLimit(req, res, next) {
    const now = Date.now();
    const clientIp = String(req.ip || req.socket?.remoteAddress || "unknown");

    for (const [key, timestamps] of feedbackRateBuckets.entries()) {
        const recent = timestamps.filter(ts => now - ts < FEEDBACK_RATE_WINDOW_MS);
        if (recent.length === 0) {
            feedbackRateBuckets.delete(key);
        } else {
            feedbackRateBuckets.set(key, recent);
        }
    }

    const recentSubmissions = (feedbackRateBuckets.get(clientIp) || [])
        .filter(ts => now - ts < FEEDBACK_RATE_WINDOW_MS);

    if (recentSubmissions.length >= FEEDBACK_RATE_MAX) {
        return res.status(429).json({
            success: false,
            message: "Too many feedback submissions. Please wait a few minutes before trying again."
        });
    }

    recentSubmissions.push(now);
    feedbackRateBuckets.set(clientIp, recentSubmissions);
    next();
}

function validateFeedbackPayload(body) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return {
            valid: false,
            message: "Invalid feedback payload."
        };
    }

    const name = sanitizeText(body.name);
    const category = sanitizeText(body.category);
    const subject = sanitizeText(body.subject);
    const description = sanitizeText(body.description, { multiline: true });
    const rawEmail = sanitizeText(body.email).toLowerCase();

    if (name.length > 80) {
        return {
            valid: false,
            message: "Name must be 80 characters or fewer."
        };
    }

    if (!FEEDBACK_CATEGORIES.includes(category)) {
        return {
            valid: false,
            message: "Please select a valid feedback category."
        };
    }

    let rating = null;
    if (
        body.rating !== undefined &&
        body.rating !== null &&
        body.rating !== ""
    ) {
        const numericRating = Number(body.rating);
        if (
            !Number.isInteger(numericRating) ||
            numericRating < 1 ||
            numericRating > 5
        ) {
            return {
                valid: false,
                message: "Rating must be a whole number between 1 and 5."
            };
        }
        rating = numericRating;
    }

    if (!subject || subject.length > 120) {
        return {
            valid: false,
            message: "Subject is required and must be 1–120 characters."
        };
    }

    if (!description || description.length > 2000) {
        return {
            valid: false,
            message: "Description is required and must be 1–2000 characters."
        };
    }

    if (rawEmail) {
        if (
            rawEmail.length > 160 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawEmail)
        ) {
            return {
                valid: false,
                message: "Please provide a valid email address."
            };
        }
    }

    return {
        valid: true,
        document: {
            name,
            category,
            rating,
            subject,
            description,
            email: rawEmail,
            status: "new",
            createdAt: new Date()
        }
    };
}

async function connectDatabase() {
    try {
        await client.connect();

        database = client.db(DATABASE_NAME);

        inventoryCollection = database.collection("inventory");

        farmingScheduleCollection =
            database.collection("farmingSchedules");

        feedbackCollection = database.collection("feedback");

        console.log("MongoDB connected successfully.");
        console.log(`Database: ${DATABASE_NAME}`);
        console.log("Collections: inventory, farmingSchedules, feedback");
    } catch (error) {
        console.error("MongoDB connection failed:", error);
        process.exit(1);
    }
}

app.get("/api/health", async (req, res) => {
    try {
        await database.command({ ping: 1 });

        res.json({
            success: true,
            message: "Server and MongoDB are working."
        });
    } catch (error) {
        console.error("Health check error:", error);

        res.status(500).json({
            success: false,
            message: "MongoDB connection failed."
        });
    }
});

/* =========================================================
   FEEDBACK API
========================================================= */

app.post(
    "/api/feedback",
    feedbackJsonParser,
    checkFeedbackRateLimit,
    async (req, res) => {
        try {
            if (!feedbackCollection) {
                return res.status(503).json({
                    success: false,
                    message: "Feedback service is temporarily unavailable."
                });
            }

            const validation = validateFeedbackPayload(req.body);

            if (!validation.valid) {
                return res.status(400).json({
                    success: false,
                    message: validation.message
                });
            }

            const result = await feedbackCollection.insertOne(
                validation.document
            );

            res.status(201).json({
                success: true,
                message: "Thank you for helping us improve!",
                feedbackId: result.insertedId
            });
        } catch (error) {
            console.error("POST feedback error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to submit feedback right now. Please try again later."
            });
        }
    }
);

/* =========================================================
   INVENTORY API
========================================================= */

app.get("/api/inventory", async (req, res) => {
    try {
        const document = await inventoryCollection.findOne({
            userId: "default-user"
        });

        res.json({
            success: true,
            inventory: document?.materials || {}
        });
    } catch (error) {
        console.error("GET inventory error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load inventory."
        });
    }
});

app.put("/api/inventory", async (req, res) => {
    try {
        const materials = req.body.materials;

        if (
            !materials ||
            typeof materials !== "object" ||
            Array.isArray(materials)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid inventory data."
            });
        }

        const normalizedInventory = {};

        Object.entries(materials).forEach(([name, value]) => {
            const key = normalizeMaterialName(name);
            const amount = Number(value);

            if (
                !key ||
                !Number.isFinite(amount) ||
                amount < 0
            ) {
                return;
            }

            normalizedInventory[key] = Math.floor(amount);
        });

        await inventoryCollection.updateOne(
            { userId: "default-user" },
            {
                $set: {
                    materials: normalizedInventory,
                    updatedAt: new Date()
                },
                $setOnInsert: {
                    userId: "default-user"
                }
            },
            { upsert: true }
        );

        res.json({
            success: true,
            inventory: normalizedInventory
        });
    } catch (error) {
        console.error("PUT inventory error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to save inventory."
        });
    }
});

app.put("/api/inventory/:material", async (req, res) => {
    try {
        const material = normalizeMaterialName(req.params.material);
        const amount = Number(req.body.amount);

        if (
            !material ||
            !Number.isFinite(amount) ||
            amount < 0 ||
            material.includes(".") ||
            material.startsWith("$")
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid material or amount."
            });
        }

        const cleanAmount = Math.floor(amount);

        await inventoryCollection.updateOne(
            { userId: "default-user" },
            {
                $set: {
                    [`materials.${material}`]: cleanAmount,
                    updatedAt: new Date()
                },
                $setOnInsert: {
                    userId: "default-user"
                }
            },
            { upsert: true }
        );

        res.json({
            success: true,
            material,
            amount: cleanAmount
        });
    } catch (error) {
        console.error("UPDATE material error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update material."
        });
    }
});

app.delete("/api/inventory", async (req, res) => {
    try {
        await inventoryCollection.deleteOne({
            userId: "default-user"
        });

        res.json({
            success: true,
            message: "Inventory reset successfully."
        });
    } catch (error) {
        console.error("DELETE inventory error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to reset inventory."
        });
    }
});

/* =========================================================
   FARMING SCHEDULE API
========================================================= */

function validateFarmingTasks(tasks) {
    if (!Array.isArray(tasks)) {
        return {
            valid: false,
            message: "Tasks must be an array."
        };
    }

    if (tasks.length > 200) {
        return {
            valid: false,
            message: "You can save up to 200 tasks."
        };
    }

    const cleanTasks = [];

    for (const task of tasks) {
        if (!task || typeof task !== "object") {
            return {
                valid: false,
                message: "Invalid task data."
            };
        }

        const id = String(task.id || "").trim();
        const day = String(task.day || "").trim();
        const material = String(task.material || "").trim();
        const quantity = Number(task.quantity);
        const notes = String(task.notes || "").trim();

        if (!id || id.length > 100) {
            return {
                valid: false,
                message: "Each task needs a valid ID."
            };
        }

        if (!WEEK_DAYS.includes(day)) {
            return {
                valid: false,
                message: "Select a valid farming day."
            };
        }

        if (!material || material.length > 120) {
            return {
                valid: false,
                message: "Material must be 1–120 characters."
            };
        }

        if (
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 1000000
        ) {
            return {
                valid: false,
                message: "Quantity must be a positive whole number."
            };
        }

        if (notes.length > 300) {
            return {
                valid: false,
                message: "Notes cannot exceed 300 characters."
            };
        }

        cleanTasks.push({
            id,
            day,
            material,
            quantity,
            notes,
            completed: task.completed === true,
            updatedAt: new Date()
        });
    }

    const uniqueIds = new Set(cleanTasks.map(task => task.id));

    if (uniqueIds.size !== cleanTasks.length) {
        return {
            valid: false,
            message: "Task IDs must be unique."
        };
    }

    return {
        valid: true,
        tasks: cleanTasks
    };
}

app.get("/api/farming-schedule", async (req, res) => {
    try {
        const document = await farmingScheduleCollection.findOne({
            userId: "default-user"
        });

        res.json({
            success: true,
            tasks: document?.tasks || []
        });
    } catch (error) {
        console.error("GET farming schedule error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load the farming schedule."
        });
    }
});

app.put("/api/farming-schedule", async (req, res) => {
    try {
        const validation = validateFarmingTasks(req.body.tasks);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: validation.message
            });
        }

        await farmingScheduleCollection.updateOne(
            { userId: "default-user" },
            {
                $set: {
                    tasks: validation.tasks,
                    updatedAt: new Date()
                },
                $setOnInsert: {
                    userId: "default-user"
                }
            },
            { upsert: true }
        );

        res.json({
            success: true,
            tasks: validation.tasks,
            message: "Farming schedule saved."
        });
    } catch (error) {
        console.error("PUT farming schedule error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to save the farming schedule."
        });
    }
});

app.delete("/api/farming-schedule", async (req, res) => {
    try {
        await farmingScheduleCollection.deleteOne({
            userId: "default-user"
        });

        res.json({
            success: true,
            message: "Farming schedule cleared."
        });
    } catch (error) {
        console.error("DELETE farming schedule error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to clear the farming schedule."
        });
    }
});

app.use((error, req, res, next) => {
    if (error && error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request payload is too large."
        });
    }

    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body."
        });
    }

    next(error);
});

/* =========================================================
   START SERVER
========================================================= */

async function startServer() {
    await connectDatabase();

    app.listen(PORT, () => {
        console.log("");
        console.log("==========================================");
        console.log(" Genshin Build Planner Backend");
        console.log("==========================================");
        console.log(`Server running at http://localhost:${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/api/health`);
        console.log("==========================================");
    });
}

startServer();
