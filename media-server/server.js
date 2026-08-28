const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 8082;

// express.static natively handles Range/Accept-Ranges headers, which video seeking requires.
app.use(express.static(path.join(__dirname, "videos")));

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.listen(PORT, () => {
  console.log(`Media server simulating edge streaming, listening on :${PORT}`);
});
