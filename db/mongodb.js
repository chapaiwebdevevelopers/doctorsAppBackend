
import { MongoClient } from "mongodb";
import "dotenv/config";

export const client = new MongoClient(
  `mongodb://${process.env.DB_USER}:${process.env.DB_PASSWORD}@ac-bxiokug-shard-00-00.qaupbfi.mongodb.net:27017,ac-bxiokug-shard-00-01.qaupbfi.mongodb.net:27017,ac-bxiokug-shard-00-02.qaupbfi.mongodb.net:27017/?ssl=true&replicaSet=atlas-riqrp9-shard-0&authSource=admin`
);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}
