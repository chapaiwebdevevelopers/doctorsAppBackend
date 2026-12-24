import { client } from "./mongodb.js";

const db = client.db("doctorsapp");

export const usersCollection = db.collection("user");
export const doctorSettingsCollection = db.collection("doctorsettings");
export const doctorScheduleCollection = db.collection("doctorschedule");
export const BookingCollection = db.collection("appointment");