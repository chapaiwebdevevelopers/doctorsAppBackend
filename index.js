import express from "express";
import cors from "cors";
import createSettingsRouter from "./doctor/settings.js";
import { connectToMongoDB } from "./db/mongodb.js";
import {
  usersCollection,
  doctorSettingsCollection,
  doctorScheduleCollection,
  BookingCollection,
} from "./db/collection.js";

import "dotenv/config";
import { ObjectId } from "mongodb";
import { authenticateJwt, requireRoles } from "./middleware/auth.js";

const app = express();
const port = process.env.PORT || 5000;
// middleware
app.use(express.json());
app.use(cors());

await connectToMongoDB();

// Doctor API
app.get("/doctors", async (req, res) => {
  const { search, specialty, availability, sort } = req.query;
  const query = { role: "doctor" };
  const doctorProjection = {
    name: 1,
    intro: 1,
    emailVerified: 1,
    image: 1,
    role: 1,
    achievements: 1,
    bmdcCertificate: 1,
    bmdcRegistration: 1,
    degreeCertificates: 1,
    degrees: 1,
    experienceYears: 1,
    experiences: 1,
    gender: 1,
    identityDocument: 1,
    profileVisibility: 1,
    qualifications: 1,
    speciality: 1,
    subSpeciality: 1,
    verificationStatus: 1,
    tags: 1,
  };

  if (search) {
    const searchableFields = [
      "name",
      "image",
      "achievements",
      "bmdcCertificate",
      "bmdcRegistration",
      "degreeCertificates",
      "degrees",
      "experienceYears",
      "experiences",
      "gender",
      "identityDocument",
      "profileVisibility",
      "qualifications",
      "speciality",
      "subSpeciality",
      "verificationStatus",
      "tags",
    ];

    query.$or = searchableFields.map((field) => ({
      [field]: { $regex: search, $options: "i" },
    }));
  }

  if (specialty) {
    query.speciality = specialty;
  }

  if (availability) {
    query.availability = availability;
  }

  const sortOptions = sort === "most_reviews" ? { reviewCount: -1 } : {};

  const result = await usersCollection
    .find(query, { projection: doctorProjection })
    .sort(sortOptions)
    .toArray();

  res.send(result);
});

// patch
app.use("/doctor/settings", createSettingsRouter(doctorSettingsCollection));

app.get("/doctor/settings", async (req, res) => {
  const { userId } = req.query;

  if (!ObjectId.isValid(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid or missing userId",
    });
  }

  const objectId = new ObjectId(userId);
  const publicProfileProjection = {
    name: 1,
    image: 1,
    role: 1,
    achievements: 1,
    degrees: 1,
    experienceYears: 1,
    experiences: 1,
    gender: 1,
    profileVisibility: 1,
    qualifications: 1,
    speciality: 1,
    subSpeciality: 1,
    verificationStatus: 1,
    tags: 1,
  };

  const [profile, settings] = await Promise.all([
    usersCollection.findOne(
      { _id: objectId, role: "doctor" },
      { projection: publicProfileProjection },
    ),
    doctorSettingsCollection.findOne({
      $or: [{ userId: objectId }, { userId }],
    }),
  ]);

  if (!profile) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  res.json({
    profile,
    settings,
  });
});

app.get("/doctor/schedule", async (req, res) => {
  const { userId } = req.query;

  if (!ObjectId.isValid(userId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid or missing userId",
    });
  }

  const schedule = await doctorScheduleCollection.findOne({
    $or: [{ userId: new ObjectId(userId) }, { userId }],
  });

  if (!schedule) {
    return res.status(404).json({
      success: false,
      message: "Doctor schedule not found",
    });
  }

  res.json(schedule);
});

// isUserId,verifyRole:doctor
app.patch(
  "/doctor/schedule",
  authenticateJwt,
  requireRoles("doctor"),
  async (req, res) => {
    const { userId: _userId, ...data } = req.body;
    const userId = req.auth.id;
    // console.log(userId,data)
    const result = await doctorScheduleCollection.updateOne(
      { userId },
      { $set: data },
      { upsert: true },
    );

    res.send(result);
  },
);

app.get("/users", async (req, res) => {
  const result = await usersCollection.find().toArray();
  res.send(result);
});
app.patch(
  "/users",
  authenticateJwt,
  requireRoles("doctor"),
  async (req, res) => {
    //email destruct because it's not changeable that's why remove before sending to to database
    const { userId: _userId, email, ...profile } = req.body;
    const userId = req.auth.id;
    // console.log(userId)
    const result = await usersCollection.updateOne(
      { _id: new ObjectId(userId) },
      { $set: profile },
      { upsert: true },
    );
    res.send(result);
  },
);

// Booking Related Api

app.post(
  "/booking",
  authenticateJwt,
  requireRoles("patient", "admin"),
  async (req, res) => {
    const booking = {
      ...req.body,
      patientId: req.auth.id,
    };
    const result = await BookingCollection.insertOne(booking);
    // console.log(result)
    res.send(result);
  },
);
app.get("/booking", async (req, res) => {
  const { doctorId, patientId } = req.query;
  const filter = {};

  if (doctorId) {
    if (!ObjectId.isValid(doctorId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid doctorId" });
    }
    filter.doctorId = doctorId; // or new ObjectId(doctorId) if stored as ObjectId
  }

  if (patientId) {
    if (!ObjectId.isValid(patientId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid patientId" });
    }
    filter.patientId = patientId; // or new ObjectId(patientId) if stored as ObjectId
  }

  const bookings = await BookingCollection.find(filter).toArray();
  res.json(bookings);
});

app.patch(
  "/booking/:id",
  authenticateJwt,
  requireRoles("admin", "system"),
  async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    const allowedStatuses = new Set([
      "pending",
      "paid",
      "approved",
      "completed",
      "cancelled",
      "failed",
      "refunded",
      "reschedule",
    ]);

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking id",
      });
    }

    if (!allowedStatuses.has(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking status",
      });
    }

    const result = await BookingCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    res.json({
      success: true,
      modifiedCount: result.modifiedCount,
    });
  },
);

app.get("/", (req, res) => {
  res.send("Doctors App Server Running");
});

app.listen(port, () => {
  console.log(`Doctor Appointment app listening on port ${port}`);
});
