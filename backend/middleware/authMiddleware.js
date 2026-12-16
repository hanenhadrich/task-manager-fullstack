const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const protect = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Not authorized. Please log in."
        });
    }

    const token = authHeader.slice(7).trim();
    if (!token || !process.env.JWT_SECRET) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET, {
            algorithms: ["HS256"]
        });

        if (!decoded.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
            return res.status(401).json({
                success: false,
                message: "Invalid authentication token."
            });
        }

        req.userId = decoded.userId;
        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
};

module.exports = { protect };
