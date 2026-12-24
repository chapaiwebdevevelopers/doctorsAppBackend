
import { Router } from "express";
import { ObjectId } from "mongodb";

export default function createSettingsRouter(doctorSettingsCollection) {
  const router = Router();

  router.patch("/", async (req, res) => {
    const { userId, ...settings } = req.body;

    if (!ObjectId.isValid(userId)) {
      return res.status(400).json({ success: false, message: "Invalid userId" });
    }

    const objectId = new ObjectId(userId);
    const result = await doctorSettingsCollection.updateOne(
      {
        $or: [
          { userId: objectId },
          { userId }
        ]
      },
      {
        $set: {
          ...settings,
          userId: objectId,
          updatedAt: new Date()
        },
        $setOnInsert: {
          createdAt: new Date()
        }
      },
      { upsert: true }
    );

    res.send(result);
  });

  return router;
}

