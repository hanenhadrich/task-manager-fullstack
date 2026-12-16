const notFound = (req, res, next) => {
    const error = new Error(`Route not found: ${req.originalUrl}`);
    error.statusCode = 404;
    next(error);
};

const errorHandler = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    let statusCode = err.statusCode || err.status || res.statusCode || 500;
    let message = err.message || "Internal Server Error";

    if (err.name === "ValidationError") {
        statusCode = 400;
        message = Object.values(err.errors).map(item => item.message).join(". ");
    } else if (err.name === "CastError") {
        statusCode = 400;
        message = "Invalid resource identifier.";
    } else if (err.code === 11000) {
        statusCode = 409;
        message = "A record with this information already exists.";
    }

    const isProduction = process.env.NODE_ENV === "production";
    if (statusCode >= 500) {
        console.error(err);
        if (isProduction) message = "An unexpected server error occurred.";
    }

    res.status(statusCode).json({
        success: false,
        message,
        ...(process.env.NODE_ENV !== "production" && statusCode >= 500
            ? { stack: err.stack }
            : {})
    });
};

module.exports = { notFound, errorHandler };
