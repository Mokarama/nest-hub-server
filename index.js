const express = require("express");
const cors = require("cors");
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
require("dotenv").config();

const app = express();

// middleware
app.use(cors());
app.use(express.json());

// MongoDB URI
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.nfqpcfv.mongodb.net/nestHubDB?retryWrites=true&w=majority`;

// Mongo client
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

// ✅ dummy verifyToken (firebase ছাড়া)
const verifyToken = (req, res, next) => {
  next();
};

async function run() {
  try {
    await client.connect();
    console.log("MongoDB connected!");

    const db = client.db("home-db");
    const homeCollection = db.collection("homes");
    const ratingCollection = db.collection("ratings");

    // ================= ROUTES =================

    // Home test
    app.get("/", (req, res) => {
      res.send("Server running perfectly!");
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
        res.send(result);
      } catch {
        res.status(500).send({ message: "Error" });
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

    // Ratings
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

    // ================= FILTER API =================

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

        if (search) {
          query.$or = [
            { propertyName: { $regex: search, $options: "i" } },
            { location: { $regex: search, $options: "i" } },
          ];
        }

        if (category) query.category = category;
        if (location) query.location = location;

        const [field, orderText] = sort.split("-");
        const order = orderText === "asc" ? 1 : -1;

        const skip = (page - 1) * limit;

        const items = await homeCollection
          .find(query)
          .sort({ [field]: order })
          .skip(parseInt(skip))
          .limit(parseInt(limit))
          .toArray();

        const total = await homeCollection.countDocuments(query);

        res.send({
          success: true,
          items,
          totalPages: Math.ceil(total / limit),
        });
      } catch {
        res.status(500).send({ message: "Error" });
      }
    });

  } catch (err) {
    console.error(err);
  }
}

run();

// ✅ Vercel export
module.exports = app;