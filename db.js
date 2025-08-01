

const mongoose = require('mongoose');

const mongoURI = "mongodb+srv://zhuoranwilsonwang:1234567890Wzr@cluster1.pi9j2xk.mongodb.net/?retryWrites=true&w=majority&appName=Cluster1";

const connectDB = async () => {
  try {
    await mongoose.connect(mongoURI);
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
