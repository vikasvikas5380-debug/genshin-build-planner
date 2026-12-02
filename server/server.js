const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const { MongoClient, ObjectId } = require("mongodb");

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
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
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

const FEEDBACK_STATUSES = ["new", "reviewed", "resolved"];

const FEEDBACK_RATE_WINDOW_MS = 10 * 60 * 1000;
const FEEDBACK_RATE_MAX =
    Number(process.env.FEEDBACK_RATE_LIMIT_MAX) > 0
        ? Number(process.env.FEEDBACK_RATE_LIMIT_MAX)
        : 10;
const feedbackRateBuckets = new Map();

const ADMIN_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const ADMIN_LOGIN_MAX_ATTEMPTS =
    Number(process.env.ADMIN_LOGIN_MAX_ATTEMPTS) > 0
        ? Number(process.env.ADMIN_LOGIN_MAX_ATTEMPTS)
        : 10;
const adminLoginBuckets = new Map();

function getAdminSecret() {
    return String(process.env.ADMIN_SECRET || "").trim();
}

function sha256Buffer(value) {
    return crypto.createHash("sha256").update(String(value)).digest();
}

function signAdminToken(adminSecret) {
    const now = Date.now();
    const payload = {
        role: "admin",
        iat: now,
        exp: now + ADMIN_TOKEN_TTL_MS
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signingKey = crypto
        .createHmac("sha256", adminSecret)
        .update("genshin-build-planner-admin-token-v1")
        .digest();
    const signature = crypto
        .createHmac("sha256", signingKey)
        .update(encodedPayload)
        .digest("base64url");

    return {
        token: `${encodedPayload}.${signature}`,
        expiresAt: new Date(payload.exp).toISOString()
    };
}

function verifyAdminToken(token, adminSecret) {
    if (!token || !adminSecret || typeof token !== "string") {
        return null;
    }

    const parts = token.split(".");
    if (parts.length !== 2) {
        return null;
    }

    const [encodedPayload, providedSignature] = parts;
    if (!encodedPayload || !providedSignature) {
        return null;
    }

    const signingKey = crypto
        .createHmac("sha256", adminSecret)
        .update("genshin-build-planner-admin-token-v1")
        .digest();
    const expectedSignature = crypto
        .createHmac("sha256", signingKey)
        .update(encodedPayload)
        .digest("base64url");

    const providedBuf = Buffer.from(providedSignature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (
        providedBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
        return null;
    }

    try {
        const payload = JSON.parse(
            Buffer.from(encodedPayload, "base64url").toString("utf8")
        );

        if (
            !payload ||
            payload.role !== "admin" ||
            typeof payload.exp !== "number" ||
            payload.exp <= Date.now()
        ) {
            return null;
        }

        return payload;
    } catch (error) {
        return null;
    }
}

function checkAdminLoginRateLimit(req, res, next) {
    const now = Date.now();
    const clientIp = String(req.ip || req.socket?.remoteAddress || "unknown");

    for (const [key, timestamps] of adminLoginBuckets.entries()) {
        const recent = timestamps.filter(ts => now - ts < ADMIN_LOGIN_WINDOW_MS);
        if (recent.length === 0) {
            adminLoginBuckets.delete(key);
        } else {
            adminLoginBuckets.set(key, recent);
        }
    }

    const recentAttempts = (adminLoginBuckets.get(clientIp) || [])
        .filter(ts => now - ts < ADMIN_LOGIN_WINDOW_MS);

    if (recentAttempts.length >= ADMIN_LOGIN_MAX_ATTEMPTS) {
        return res.status(429).json({
            success: false,
            message: "Too many login attempts. Please wait 15 minutes before trying again."
        });
    }

    req._adminLoginIp = clientIp;
    next();
}

function recordFailedAdminLogin(clientIp) {
    const now = Date.now();
    const recent = (adminLoginBuckets.get(clientIp) || [])
        .filter(ts => now - ts < ADMIN_LOGIN_WINDOW_MS);
    recent.push(now);
    adminLoginBuckets.set(clientIp, recent);
}

function clearAdminLoginFailures(clientIp) {
    adminLoginBuckets.delete(clientIp);
}

function requireAdminAuth(req, res, next) {
    const adminSecret = getAdminSecret();
    if (!adminSecret || adminSecret.length < 8) {
        return res.status(503).json({
            success: false,
            message: "Admin authentication is not configured on the server."
        });
    }

    const authHeader = String(req.headers.authorization || "");
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : "";

    const payload = verifyAdminToken(token, adminSecret);
    if (!payload) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized. Please sign in as administrator."
        });
    }

    req.admin = payload;
    next();
}

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeFeedbackDocument(doc) {
    if (!doc) {
        return null;
    }

    const rawStatus = String(doc.status || "new").toLowerCase();
    const status = FEEDBACK_STATUSES.includes(rawStatus) ? rawStatus : "new";

    return {
        _id: String(doc._id),
        name: String(doc.name || ""),
        category: String(doc.category || "General Suggestion"),
        rating:
            typeof doc.rating === "number" && doc.rating >= 1 && doc.rating <= 5
                ? doc.rating
                : null,
        subject: String(doc.subject || ""),
        description: String(doc.description || ""),
        email: String(doc.email || ""),
        status,
        createdAt: doc.createdAt instanceof Date
            ? doc.createdAt.toISOString()
            : doc.createdAt || null,
        updatedAt: doc.updatedAt instanceof Date
            ? doc.updatedAt.toISOString()
            : doc.updatedAt || null
    };
}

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
   FEEDBACK API (PUBLIC)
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
   ADMIN AUTH & FEEDBACK MANAGEMENT API
========================================================= */

app.post("/api/admin/login", checkAdminLoginRateLimit, (req, res) => {
    const adminSecret = getAdminSecret();
    if (!adminSecret || adminSecret.length < 8) {
        return res.status(503).json({
            success: false,
            message: "Admin authentication is not configured on the server."
        });
    }

    const providedSecret = String(
        req.body?.secret ?? req.body?.password ?? ""
    ).trim();

    if (!providedSecret) {
        return res.status(400).json({
            success: false,
            message: "Please enter the admin secret."
        });
    }

    const expectedHash = sha256Buffer(adminSecret);
    const providedHash = sha256Buffer(providedSecret);

    if (!crypto.timingSafeEqual(providedHash, expectedHash)) {
        recordFailedAdminLogin(req._adminLoginIp);
        return res.status(401).json({
            success: false,
            message: "Invalid admin secret."
        });
    }

    clearAdminLoginFailures(req._adminLoginIp);
    const { token, expiresAt } = signAdminToken(adminSecret);

    res.json({
        success: true,
        token,
        expiresAt
    });
});

app.get("/api/admin/verify", requireAdminAuth, (req, res) => {
    res.json({
        success: true,
        authenticated: true,
        expiresAt: new Date(req.admin.exp).toISOString()
    });
});

app.post("/api/admin/logout", requireAdminAuth, (req, res) => {
    res.json({
        success: true,
        message: "Signed out successfully."
    });
});

app.get("/api/admin/feedback/stats", requireAdminAuth, async (req, res) => {
    try {
        if (!feedbackCollection) {
            return res.status(503).json({
                success: false,
                message: "Feedback database is unavailable."
            });
        }

        const grouped = await feedbackCollection.aggregate([
            {
                $group: {
                    _id: {
                        $toLower: {
                            $ifNull: ["$status", "new"]
                        }
                    },
                    count: { $sum: 1 }
                }
            }
        ]).toArray();

        const stats = {
            total: 0,
            new: 0,
            reviewed: 0,
            resolved: 0
        };

        grouped.forEach(entry => {
            const count = Number(entry.count) || 0;
            stats.total += count;

            if (entry._id === "reviewed") {
                stats.reviewed += count;
            } else if (entry._id === "resolved") {
                stats.resolved += count;
            } else {
                stats.new += count;
            }
        });

        res.json({
            success: true,
            stats
        });
    } catch (error) {
        console.error("GET admin feedback stats error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load feedback statistics."
        });
    }
});

app.get("/api/admin/feedback", requireAdminAuth, async (req, res) => {
    try {
        if (!feedbackCollection) {
            return res.status(503).json({
                success: false,
                message: "Feedback database is unavailable."
            });
        }

        const query = {};

        const categoryParam = sanitizeText(req.query.category);
        if (categoryParam && categoryParam.toLowerCase() !== "all") {
            if (!FEEDBACK_CATEGORIES.includes(categoryParam)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid category filter."
                });
            }
            query.category = categoryParam;
        }

        const statusParam = sanitizeText(req.query.status).toLowerCase();
        if (statusParam && statusParam !== "all") {
            if (!FEEDBACK_STATUSES.includes(statusParam)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter."
                });
            }

            if (statusParam === "new") {
                query.$or = [
                    { status: "new" },
                    { status: { $exists: false } },
                    { status: null }
                ];
            } else {
                query.status = statusParam;
            }
        }

        const searchParam = sanitizeText(req.query.search).slice(0, 120);
        if (searchParam) {
            const regex = new RegExp(escapeRegex(searchParam), "i");
            const searchFilter = {
                $or: [
                    { subject: regex },
                    { name: regex },
                    { description: regex }
                ]
            };

            if (query.$or) {
                query.$and = [{ $or: query.$or }, searchFilter];
                delete query.$or;
            } else {
                query.$or = searchFilter.$or;
            }
        }

        const documents = await feedbackCollection
            .find(query)
            .sort({ createdAt: -1, _id: -1 })
            .limit(500)
            .toArray();

        const items = documents.map(serializeFeedbackDocument);

        res.json({
            success: true,
            items,
            count: items.length
        });
    } catch (error) {
        console.error("GET admin feedback list error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load feedback submissions."
        });
    }
});

app.patch("/api/admin/feedback/:id/status", requireAdminAuth, async (req, res) => {
    try {
        if (!feedbackCollection) {
            return res.status(503).json({
                success: false,
                message: "Feedback database is unavailable."
            });
        }

        const feedbackId = String(req.params.id || "").trim();
        if (!ObjectId.isValid(feedbackId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback ID."
            });
        }

        const nextStatus = sanitizeText(req.body?.status).toLowerCase();
        if (!FEEDBACK_STATUSES.includes(nextStatus)) {
            return res.status(400).json({
                success: false,
                message: "Status must be new, reviewed, or resolved."
            });
        }

        const updatedDoc = await feedbackCollection.findOneAndUpdate(
            { _id: new ObjectId(feedbackId) },
            {
                $set: {
                    status: nextStatus,
                    updatedAt: new Date()
                }
            },
            { returnDocument: "after" }
        );

        if (!updatedDoc) {
            return res.status(404).json({
                success: false,
                message: "Feedback entry not found."
            });
        }

        res.json({
            success: true,
            message: "Feedback status updated.",
            item: serializeFeedbackDocument(updatedDoc)
        });
    } catch (error) {
        console.error("PATCH admin feedback status error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update feedback status."
        });
    }
});

app.delete("/api/admin/feedback/:id", requireAdminAuth, async (req, res) => {
    try {
        if (!feedbackCollection) {
            return res.status(503).json({
                success: false,
                message: "Feedback database is unavailable."
            });
        }

        const feedbackId = String(req.params.id || "").trim();
        if (!ObjectId.isValid(feedbackId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid feedback ID."
            });
        }

        const result = await feedbackCollection.deleteOne({
            _id: new ObjectId(feedbackId)
        });

        if (result.deletedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Feedback entry not found."
            });
        }

        res.json({
            success: true,
            message: "Feedback entry deleted."
        });
    } catch (error) {
        console.error("DELETE admin feedback error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to delete feedback entry."
        });
    }
});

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
