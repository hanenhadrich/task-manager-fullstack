
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// EMAIL VALIDATION
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// PASSWORD VALIDATION
function validatePassword(password) {
    if (typeof password !== "string") {
        return "Le mot de passe est obligatoire.";
    }

    if (password.length < 8) {
        return "Le mot de passe doit contenir au moins 8 caractères.";
    }

    if (!/[A-Z]/.test(password)) {
        return "Le mot de passe doit contenir au moins une majuscule.";
    }

    if (!/[a-z]/.test(password)) {
        return "Le mot de passe doit contenir au moins une minuscule.";
    }

    if (!/[0-9]/.test(password)) {
        return "Le mot de passe doit contenir au moins un chiffre.";
    }

    if (!/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/;'`~]/.test(password)) {
        return "Le mot de passe doit contenir au moins un caractère spécial.";
    }

    return null;
}

// SEND EMAIL - BREVO HTTP API (HTTPS, PORT 443)
async function sendBrevoEmail({ to, toName, subject, html }) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.EMAIL_FROM;

    if (!apiKey) {
        throw new Error("BREVO_API_KEY is not configured");
    }

    if (!senderEmail) {
        throw new Error("EMAIL_FROM is not configured");
    }

    const response = await fetch(
        "https://api.brevo.com/v3/smtp/email",
        {
            method: "POST",
            headers: {
                "accept": "application/json",
                "api-key": apiKey,
                "content-type": "application/json"
            },
            body: JSON.stringify({
                sender: {
                    name: "TaskFlow",
                    email: senderEmail
                },
                to: [{
                    email: to,
                    name: toName
                }],
                subject,
                htmlContent: html
            })
        }
    );

    const responseText = await response.text();
    let responseData = {};

    try {
        responseData = responseText
            ? JSON.parse(responseText)
            : {};
    } catch {
        responseData = { message: responseText };
    }

    if (!response.ok) {
        const error = new Error(
            responseData.message ||
            `Brevo API request failed with status ${response.status}`
        );

        error.status = response.status;
        error.response = responseData;

        throw error;
    }

    return responseData;
}

// REGISTER
router.post("/register", async (req, res, next) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "Veuillez fournir le nom, l'adresse e-mail et le mot de passe."
            });
        }

        const trimmedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (trimmedName.length < 2 || trimmedName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Le nom doit contenir entre 2 et 50 caractères."
            });
        }

        if (!isValidEmail(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Veuillez fournir une adresse e-mail valide."
            });
        }

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse e-mail est déjà enregistrée."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: trimmedName,
            email: normalizedEmail,
            password: hashedPassword
        });

        return res.status(201).json({
            success: true,
            message: "Inscription réussie.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse e-mail est déjà enregistrée."
            });
        }

        next(error);
    }
});

// LOGIN
router.post("/login", async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Veuillez fournir votre adresse e-mail et votre mot de passe."
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Adresse e-mail ou mot de passe incorrect."
            });
        }

        const passwordIsValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordIsValid) {
            return res.status(401).json({
                success: false,
                message: "Adresse e-mail ou mot de passe incorrect."
            });
        }

        const token = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(200).json({
            success: true,
            message: "Connexion réussie.",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        next(error);
    }
});

// FORGOT PASSWORD
router.post("/forgot-password", async (req, res, next) => {
    try {
        const { email } = req.body;

        if (!email || !isValidEmail(email.trim())) {
            return res.status(400).json({
                success: false,
                message: "Veuillez fournir une adresse e-mail valide."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await User.findOne({
            email: normalizedEmail
        });

        const successMessage =
            "Si un compte existe avec cette adresse, un lien de réinitialisation sera envoyé.";

        if (!user) {
            return res.status(200).json({
                success: true,
                message: successMessage
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");

        const hashedResetToken = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");

        user.resetPasswordToken = hashedResetToken;
        user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;

        await user.save();

        const frontendUrl = process.env.FRONTEND_URL;

        if (!frontendUrl) {
            throw new Error("FRONTEND_URL is not configured");
        }

        const safeFrontendUrl = frontendUrl.replace(/\/+$/, "");

        const resetUrl =
            `${safeFrontendUrl}/html/reset-password.html?token=${resetToken}`;

        const safeName = String(user.name).replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[character])
        );

        console.log(
            "Password reset: sending email through Brevo API..."
        );

        await sendBrevoEmail({
            to: user.email,
            toName: safeName,
            subject: "TaskFlow - Reset Your Password",

            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px; color: #333;">
                    <h2 style="color: #6254e7;">Reset Your Password</h2>

                    <p>Hello ${safeName},</p>

                    <p>We received a request to reset your TaskFlow password.</p>

                    <p>Click the button below to choose a new password:</p>

                    <p style="margin: 30px 0;">
                        <a href="${resetUrl}"
                           style="background: #6254e7; color: white; padding: 14px 24px; text-decoration: none; border-radius: 8px;">
                           Reset Password
                        </a>
                    </p>

                    <p>This link expires in 15 minutes.</p>

                    <p>If you did not request a password reset, you can ignore this email.</p>

                    <p>TaskFlow Team</p>
                </div>
            `
        });

        console.log("Password reset email accepted by Brevo.");

        return res.status(200).json({
            success: true,
            message: successMessage
        });

    } catch (error) {
        console.error("FORGOT PASSWORD ERROR:", {
            message: error.message,
            code: error.code,
            status: error.status,
            response: error.response
        });

        next(error);
    }
});

// RESET PASSWORD
router.post("/reset-password", async (req, res, next) => {
    try {
        const { token, password } = req.body;

        if (!token || !password) {
            return res.status(400).json({
                success: false,
                message: "Veuillez fournir le lien de réinitialisation et le nouveau mot de passe."
            });
        }

        const passwordError = validatePassword(password);

        if (passwordError) {
            return res.status(400).json({
                success: false,
                message: passwordError
            });
        }

        const hashedToken = crypto
            .createHash("sha256")
            .update(token)
            .digest("hex");

        const user = await User.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpires: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "Le lien de réinitialisation est invalide ou a expiré."
            });
        }

        user.password = await bcrypt.hash(password, 12);

        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Mot de passe modifié avec succès. Veuillez vous connecter."
        });

    } catch (error) {
        next(error);
    }
});

// GET CONNECTED USER PROFILE
router.get("/me", protect, async (req, res, next) => {
    try {
        const user = await User.findById(req.userId).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                createdAt: user.createdAt
            }
        });

    } catch (error) {
        next(error);
    }
});

// UPDATE CONNECTED USER PROFILE
router.put("/me", protect, async (req, res, next) => {
    try {
        const { name, email } = req.body;

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Please provide name and email"
            });
        }

        const trimmedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (trimmedName.length < 2 || trimmedName.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Name must contain between 2 and 50 characters"
            });
        }

        if (!isValidEmail(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail,
            _id: { $ne: req.userId }
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "This email is already used by another account"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.userId,
            {
                name: trimmedName,
                email: normalizedEmail
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered"
            });
        }

        next(error);
    }
});

module.exports = router;
