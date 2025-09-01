// ---------------- IMPORTS ----------------
require("dotenv").config();
const express = require("express");
const admin = require("firebase-admin");
const bodyParser = require("body-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const cors = require("cors");
const multer = require("multer"); // for file uploads
const path = require("path");

// ---------------- APP INIT ----------------
const app = express();
app.use(cors());
app.use(bodyParser.json());

// ---------------- FIREBASE INIT ----------------
// 🔥 Load service account path from .env
const serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// ---------------- MULTER UPLOAD CONFIG ----------------
// 🔥 Upload directory from .env
const uploadDir = process.env.UPLOAD_DIR || "uploads";
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname)); // unique filename
  },
});
const upload = multer({ storage });

// ---------------- AUTH MIDDLEWARE ----------------
const authMiddleware = (req, res, next) => {
  const token = req.headers["authorization"]?.split(" ")[1];
  if (!token) return res.status(403).json({ success: false, message: "No token provided" });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || "secretkey");
    req.user = decoded; // attach user info
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
};

// ---------------- ROOT ROUTE ----------------
app.get("/", (req, res) => {
  res.send("🚀 Voice Translation Backend is running successfully!");
});

// ---------------- CREATE USER ----------------
app.post(
  "/users",
  [
    body("name").notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 chars"),
    body("role").notEmpty().withMessage("Role is required"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { name, email, password, role } = req.body;

      // Check if email already exists
      const existingUser = await db.collection("users").where("email", "==", email).get();
      if (!existingUser.empty) {
        return res.status(400).json({ success: false, message: "Email already registered" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const newUser = { name, email, password: hashedPassword, role };
      const userRef = await db.collection("users").add(newUser);

      res.status(201).json({
        success: true,
        message: "User created successfully",
        data: { id: userRef.id, name, email, role },
      });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
);

// ---------------- LOGIN ----------------
app.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { email, password } = req.body;
      const snapshot = await db.collection("users").where("email", "==", email).get();

      if (snapshot.empty) {
        return res.status(404).json({ success: false, message: "User not found" });
      }

      let userData, userId;
      snapshot.forEach((doc) => {
        userId = doc.id;
        userData = doc.data();
      });

      const isPasswordValid = await bcrypt.compare(password, userData.password);
      if (!isPasswordValid) {
        return res.status(401).json({ success: false, message: "Invalid credentials" });
      }

      const token = jwt.sign(
        { id: userId, role: userData.role },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
      );

      res.status(200).json({ success: true, message: "Login successful", token });
    } catch (error) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
);

// ---------------- FILE UPLOAD TEST ----------------
// 🔥 Example file upload route
app.post("/upload", authMiddleware, upload.single("file"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: "No file uploaded" });
  }
  res.status(200).json({ success: true, message: "File uploaded", file: req.file });
});

// ---------------- START SERVER ----------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running at http://localhost:${PORT}`));
