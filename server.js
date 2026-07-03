/* ==================================
   server.js — Thimar Foods website
   ================================== */
const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");
const nodemailer = require("nodemailer");

const app = express();

app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

// Serve static files from /public
app.use(express.static(path.join(__dirname, "public")));

// Home route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Local Postfix transport
const transporter = nodemailer.createTransport({
  host: "localhost",
  port: 25,
  secure: false,
  tls: { rejectUnauthorized: false },
});

const MAIL_FROM = process.env.MAIL_FROM || '"Thimar Foods Website" <noreply@gscwarehousing.com>';
const MAIL_TO = process.env.MAIL_TO || "carson.smith@gscwarehousing.com";

// Contact + wholesale quote submissions
app.post("/send-email", async (req, res) => {
  try {
    const { formType, name, email, message, company, phone, channel, products } = req.body;

    if (!name || !email) {
      return res.status(400).json({ error: "Name and email are required." });
    }

    const isQuote = formType === "quote";
    const lines = [`Name: ${name}`, `Email: ${email}`];
    if (company) lines.push(`Company: ${company}`);
    if (phone) lines.push(`Phone / WhatsApp: ${phone}`);
    if (channel) lines.push(`Channel: ${channel}`);
    if (products) lines.push(`Products of interest: ${products}`);
    if (message) lines.push(`Message: ${message}`);

    await transporter.sendMail({
      from: MAIL_FROM,
      to: MAIL_TO,
      replyTo: email,
      subject: isQuote
        ? `Thimar — wholesale quote request from ${name}`
        : `Thimar — contact message from ${name}`,
      text: lines.join("\n"),
    });

    return res.status(200).json({ message: "Email sent successfully!" });
  } catch (error) {
    console.error("Error in /send-email:", error);
    return res.status(500).json({ error: "Failed to send email." });
  }
});

// Catch-all 404 → home (single-page site)
app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Thimar Foods website running on port ${PORT}`);
});
