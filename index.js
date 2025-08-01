const express = require("express");
const cors = require("cors");
const app = express();
const port = process.env.PORT || 3000;
var admin = require("firebase-admin");
app.use(express.json());
require("dotenv").config();

app.use(cors());

const decoded = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString(
  "utf8"
);
const serviceAccount = JSON.parse(decoded);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@fixhut.ygusvt2.mongodb.net/?retryWrites=true&w=majority&appName=FixHut`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer")) {
    return res.status(401).send({ message: "Unauthorized Access" });
  }
  const token = authHeader.split(" ")[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(401).send({ message: "Unauthorized Access" });
  }
};

const verifyTokenEmail = (req, res, next) => {
  if (req.query.email !== req.decoded.email) {
    return res.status(403).send({ message: "Forbidden Access" });
  }
  next();
};

async function run() {
  try {
    // await client.connect();
    const database = client.db("fixhutDB");
    const servicesCollection = database.collection("services");
    const bookingCollection = database.collection("bookings");
    app.post("/add-service", verifyFirebaseToken, async (req, res) => {
      const result = await servicesCollection.insertOne(req.body);
      res.send(result);
    });
    app.get(
      "/manage-services",
      verifyFirebaseToken,
      verifyTokenEmail,
      async (req, res) => {
        const email = req.query.email;
        const result = await servicesCollection
          .find({ providerEmail: email })
          .toArray();
        res.send(result);
      }
    );

    app.put("/edit-service/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          title: req.body.title,
          image: req.body.image,
          description: req.body.description,
          price: req.body.price,
          location: req.body.location,
        },
      };
      const options = { upsert: true };
      const result = await servicesCollection.updateOne(
        filter,
        updateDoc,
        options
      );

      res.send(result);
    });
    app.delete("/delete-service/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const cursor = { _id: new ObjectId(id) };
      const result = await servicesCollection.deleteOne(cursor);
      res.send(result);
    });
    app.get("/services", async (req, res) => {
      const result = await servicesCollection.find({}).toArray();
      res.send(result);
    });
    app.get("/services/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const cursor = { _id: new ObjectId(id) };
      const result = await servicesCollection.findOne(cursor);
      res.send(result);
    });

    app.post("/book", verifyFirebaseToken, async (req, res) => {
      const result = await bookingCollection.insertOne(req.body);
      res.send(result);
    });

    app.get(
      "/booked-services",
      verifyFirebaseToken,
      verifyTokenEmail,
      async (req, res) => {
        const email = req.query.email;

        const result = await bookingCollection
          .find({ userEmail: email })
          .toArray();

        res.send(result);
      }
    );
    app.get(
      "/service-todo",
      verifyFirebaseToken,
      verifyTokenEmail,
      async (req, res) => {
        const email = req.query.email;

        const result = await bookingCollection
          .find({ providerEmail: email })
          .toArray();

        res.send(result);
      }
    );

    app.put("/update-status/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          status: req.body.statusValue,
        },
      };

      const options = { upsert: true };
      const result = await bookingCollection.updateOne(
        filter,
        updateDoc,
        options
      );
      res.send(result);
    });

    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    //await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("FixHut Server");
});

app.listen(port, () => {
  console.log(`Server running on port ${port}
`);
});
