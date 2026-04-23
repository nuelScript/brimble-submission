const http = require("http");
http
  .createServer((req, res) => res.end("Hello from Brimble Deployment!"))
  .listen(3000);
