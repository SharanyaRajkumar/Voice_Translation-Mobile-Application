const express = require("express");
const admin = require("firebase-admin");
const bodyParser = require("body-parser");

// Initialize Express
const app = express();
app.use(bodyParser.json());

// Initialize Firebase Admin SDK
const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

// ---------------------- ROOT ROUTE ----------------------
app.get("/", (req, res) => {
  res.send("🚀 Travaco Backend is running successfully!");
});

// ---------------------- CREATE USER ----------------------
app.post("/users", async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).send({ error: "All fields are required" });
    }

    const newUser = {
      name,
      email,
      password,
      role,
    };

    const userRef = await db.collection("users").add(newUser);
    res.status(201).send({ id: userRef.id, ...newUser });
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// ---------------------- GET USER BY ID ----------------------
app.get("/users/:id", async (req, res) => {
  try {
    const userId = req.params.id;
    const userRef = db.collection("users").doc(userId);
    const doc = await userRef.get();

    if (!doc.exists) {
      return res.status(404).send({ error: "User not found" });
    }

    res.status(200).send(doc.data());
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// ---------------------- DELETE USER BY ID ----------------------
app.delete("/users/:id", async (req, res) => {
  try {
    const userId = req.params.id;
    const userRef = db.collection("users").doc(userId);

    const doc = await userRef.get();
    if (!doc.exists) {
      return res.status(404).send({ error: "User not found" });
    }

    await userRef.delete();
    res.status(200).send({ message: "User deleted successfully" });
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// ---------------------- START SERVER ----------------------
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
