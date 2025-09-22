const express = require("express");
const bodyParser = require("body-parser");
const sqlite3 = require("sqlite3").verbose();
const nodemailer = require("nodemailer");
const cron = require("node-cron");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

const db = new sqlite3.Database("./db.sqlite", (err) => {
  if (err) console.error("DB error:", err);
  else console.log("SQLite DB connected.");
});

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    dob TEXT NOT NULL
  )
`);

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("views"));

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/views/index.html");
});

app.post("/add", (req, res) => {
  const { username, email, dob } = req.body;

  db.run(
    "INSERT OR IGNORE INTO users (username, email, dob) VALUES (?, ?, ?)",
    [username, email, dob],
    function (err) {
      if (err) {
        console.error(err.message);
        return res.status(500).send("Error saving user.");
      }
      res.send("User saved successfully. <a href='/'>Go back</a>");
    }
  );
});


const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_PASS,
  },
});

cron.schedule("0 7 * * *", () => {
  const today = new Date().toISOString().slice(5, 10); // "MM-DD"

  db.all("SELECT * FROM users WHERE substr(dob,6,5) = ?", [today], (err, rows) => {
    if (err) {
      console.error("DB error:", err);
      return;
    }

    rows.forEach((user) => {
      const mailOptions = {
        from: process.env.GMAIL_USER,
        to: user.email,
        subject: "🎉 Happy Birthday!",
        html: `
          <h2>Happy Birthday, ${user.username} 🎂</h2>
          <p>Wishing you a day filled with joy, love, and surprises. 🎁</p>
          <p>Best regards,<br> Your Company Team</p>
        `,
      };

      transporter.sendMail(mailOptions, (error, info) => {
        if (error) console.error("Email error:", error);
        else console.log("Birthday email sent to:", user.email);
      });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

