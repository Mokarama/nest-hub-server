const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();

// ================= MIDDLEWARE =================
app.use(cors());
app.use(express.json());

// ================= MONGODB =================
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.nfqpcfv.mongodb.net/nestHubDB?retryWrites=true&w=majority`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// ✅ Dummy auth middleware (Firebase ছাড়া)
const verifyToken = (req, res, next) => {
  next();
};

// ================= RUN SERVER =================
async function run() {
  try {
    await client.connect();
    console.log("✅ MongoDB connected!");

    const db = client.db("home-db");
    const homeCollection = db.collection("homes");
    const ratingCollection = db.collection("ratings");

    // ================= ROUTES =================

    // Root
    app.get("/", (req, res) => {
      res.send("🚀 Server running perfectly!");
    });

    // Get all homes
    app.get("/homes", async (req, res) => {
      const result = await homeCollection.find().toArray();
      res.send(result);
    });

    // Get single home
    app.get("/homes/:id", async (req, res) => {
      try {
        const result = await homeCollection.findOne({
          _id: new ObjectId(req.params.id),
        });

        if (!result) {
          return res.status(404).send({ message: "Not found" });
        }

        res.send(result);
      } catch {
        res.status(500).send({ message: "Invalid ID" });
      }
    });

    // Add home
    app.post("/homes", verifyToken, async (req, res) => {
      const data = req.body;
      data.createdAt = new Date();

      const result = await homeCollection.insertOne(data);
      res.send({ success: true, result });
    });

    // Update home
    app.put("/homes/:id", verifyToken, async (req, res) => {
      const result = await homeCollection.updateOne(
        { _id: new ObjectId(req.params.id) },
        { $set: req.body }
      );
      res.send({ success: true, result });
    });

    // Delete home
    app.delete("/homes/:id", verifyToken, async (req, res) => {
      const result = await homeCollection.deleteOne({
        _id: new ObjectId(req.params.id),
      });
      res.send({ success: true, result });
    });

    // ================= RATINGS =================

    app.post("/add-rating", verifyToken, async (req, res) => {
      const data = req.body;
      data.createdAt = new Date();

      const result = await ratingCollection.insertOne(data);
      res.send({ success: true, result });
    });

    app.get("/property-ratings/:id", async (req, res) => {
      const ratings = await ratingCollection
        .find({ propertyId: req.params.id })
        .toArray();

      res.send(ratings);
    });

    // ================= FILTER + PAGINATION =================

    app.get("/properties", async (req, res) => {
      try {
        const {
          search = "",
          category = "",
          location = "",
          sort = "createdAt-desc",
          page = 1,
          limit = 8,
        } = req.query;

        const query = {};

        // Search
        if (search) {
          query.$or = [
            { propertyName: { $regex: search, $options: "i" } },
            { location: { $regex: search, $options: "i" } },
          ];
        }

        // Filters
        if (category) query.category = category;
        if (location) query.location = location;

        // Sort
        const [field, orderText] = sort.split("-");
        const order = orderText === "asc" ? 1 : -1;

        // Pagination
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const items = await homeCollection
          .find(query)
          .sort({ [field]: order })
          .skip(skip)
          .limit(parseInt(limit))
          .toArray();

        const total = await homeCollection.countDocuments(query);

        res.send({
          success: true,
          items,
          totalItems: total,
          totalPages: Math.ceil(total / limit),
          currentPage: parseInt(page),
        });
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Server Error" });
      }
    });

  } catch (err) {
    console.error("❌ MongoDB connection failed:", err);
  }
}

run();

// ================= EXPORT (Vercel) =================
module.exports = app;